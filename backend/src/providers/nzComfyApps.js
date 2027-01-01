'use strict';
const sharp = require('sharp');
const apps = require('../shared/nzComfyApps.json');
const models = kind => Object.keys(apps).filter(id => apps[id].kind === kind);
const image = models('image'), video = models('video'), audio = models('audio');
const required = (valid, message) => { if (!valid) throw Object.assign(new Error(message), { status: 400 }); };
const MiB = 1024 ** 2;
const ranges = ['max_seconds','seconds','start_time','end_time','frame_load_cap','skip_first_frames'];

const studio = new Set(['comfyui-h3-dasiwa-avatar','comfyui-h3-singularity-v3','comfyui-h3-dasiwa-v6','comfyui-everworld-omni-1']);
const isSequence = model => ['drama-script','smart-erase'].includes(model);
const isTool = model => model === 'comfyui-astra-fi' || model === 'smart-erase';

function videoTool(request) {
  const { model } = request;
  const meta = {};
  if (model === 'comfyui-astra-fi') {
    meta.frame_rate = request.frame_rate ?? 60;
    required(Number.isInteger(meta.frame_rate) && meta.frame_rate >= 2 && meta.frame_rate <= 120,'Expected 2–120 fps');
  } else {
    function option(k, values) {
      const value = request[k] ?? values[0];
      required(values.includes(value), 'Invalid ' + k);
      meta[k] = value;
    }
    option('mode',['auto','manual']);
    option('output_encode_mode',['Quality','Size']);
    option('output_format',['mp4','mov']);
    const presets = request.presets ?? ['all'];
    required(Array.isArray(presets) && ['all','subtitle','watermark','subtitle+watermark','watermark+subtitle'].includes(presets.join('+'))
      && presets.every(k => ['all','subtitle','watermark'].includes(k)), 'Invalid presets');
    meta.presets = presets;
    if (meta.mode === 'manual') {
      const rules = request.erase_hint_rules;
      required(Array.isArray(rules) && rules.length >= 1 && rules.length <= 400,'Expected 1–400 erase rules');
      const time = ['startTime','endTime'], rect = ['topLeftX','topLeftY','bottomRightX','bottomRightY'];
      for (const r of rules) {
        required(r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).length &&
          Object.keys(r).every(k => [...time,...rect].includes(k) && Number.isFinite(r[k]) && r[k]>=0 && (!rect.includes(k) || r[k]<=1)),
          'Invalid rule (seconds ≥ 0; coordinates 0–1)');
        if (time.some(k=>Object.hasOwn(r,k))) required(r.startTime < r.endTime,'Invalid time range');
        if (rect.some(k=>Object.hasOwn(r,k))) required(r.topLeftX < r.bottomRightX && r.topLeftY < r.bottomRightY,'Invalid rectangle');
      }
      meta.erase_hint_rules = rules;
    }
  }
  return meta;
}

function prepare(request) {
  const { model, images = [], audios = [], videos = [], params = {} } = request;
  required(isTool(model) || Object.hasOwn(apps, model), 'Unknown ComfyUI app');
  const spec = isTool(model) ? {kind:'video',inputs:{videos:[1,1]},fields:{}} : apps[model];
  const payload = { model }, meta = isTool(model) ? videoTool(request) : {};
  for (const [key, list] of Object.entries({ images, audios, videos })) {
    const [min, max] = spec.inputs[key] || [0,0];
    required(Array.isArray(list) && list.length >= min && list.length <= max &&
      list.every(s => typeof s === 'string' && s.trim()), model + ': ' + key + ' ' + min + '–' + max);
  }
  const text = request.prompt ?? '';
  required(typeof text === 'string', 'Invalid prompt');
  const prompt = text.trim();
  required(spec.prompt || !prompt, 'This app does not take a prompt');
  required(!(spec.prompt > 0) || prompt, 'Prompt required');
  if (prompt) {
    required(spec.prompt === true || Array.from(prompt).length <= Math.abs(spec.prompt), 'Prompt too long');
    payload.prompt = prompt;
  }
  required(params && typeof params === 'object' && !Array.isArray(params) &&
    Object.keys(params).every(k => Object.hasOwn(spec.fields,k)), 'Unsupported ComfyUI parameter');
  for (const [k, field] of Object.entries(spec.fields)) {
    const v = Object.hasOwn(params,k) ? params[k] : Array.isArray(field) ? field[0] : field;
    if (typeof field === 'string') {
      required(typeof v === 'string', k);
      if (model === 'drama-script') required([...v].length <= (k==='script_format_example' ? 16384 : 4096), 'Script formatting too long');
      if (v.trim()) meta[k] = v.trim();
      continue;
    }
    if (k === 'megapixels' || k === 'scale_by')
      required(Number.isFinite(v) && v >= field[1] && v <= field[2], k);
    else if (!Array.isArray(field)) required(typeof v === 'boolean', k);
    else if (ranges.includes(k) || k==='motion_strength' || k==='duration_seconds' && (studio.has(model) || model==='comfyui-h3-video-edit') || k === 'reference_resolution' && model === 'comfyui-h3-character-swap')
      required(Number.isInteger(v) && v >= field[1] && v <= field[2], k);
    else required(field.includes(v), k);
    if (k === 'seconds') { payload.seconds = String(v); meta.resolution = '720p'; }
    else if (k === 'enhance_prompt' && model !== 'comfyui-h3-video-edit') { if (v) payload.enhance_prompt = true; }
    else meta[k] = v;
  }
  if (model === 'drama-script' && meta.voice_language === 'auto') delete meta.voice_language;
  if (model === 'comfyui-h3-singularity-v3' && meta.resolution==='0.7MP')
    required(meta.duration_seconds<=15,'0.7MP: 5–15s');
  if (model === 'comfyui-yue2-v2')
    required(!(meta.cot === 'off' && meta.abc), 'ABC score requires full or melody planning');
  if ('start_time' in meta) {
    const cap = model === 'comfyui-h3-audio' ? 15 : meta.resolution === '1024p' ? 5 : 14;
    required(meta.end_time > meta.start_time && meta.end_time - meta.start_time <= cap, 'Audio clip: 1–' + cap + 's');
  }
  if (model === 'comfyui-h3-continue') {
    const extras = videos.length - Number(meta.context_enabled);
    required(extras >= 0 && extras <= 3, 'Context first, then 0–3 video references');
    if (extras || audios.length || images.length > 1)
      required(meta.duration_seconds === 5 && meta.resolution === '0.5MP', 'Multiple references: 0.5MP / 5s');
  }
  if (model === 'comfyui-h3-person-swap') {
    required(videos.length === 1 + Number(meta.context_enabled), 'Source video first; enable context for a second video');
    required(meta.duration_seconds === 5 || parseFloat(meta.resolution) <= 1, '1.5MP / 2MP: 5s only');
  }
  if (meta.reference_resolution === 640) required(meta.frame_load_cap <= 720,'640: ≤720 frames');
  return { payload, meta, spec, inputs: { images, audios, videos } };
}

function pcm(buffer, tts, end) {
  const b = buffer, read = off => b.toString('ascii',off,off+4);
  required(read(0) === 'RIFF' && read(8) === 'WAVE', 'Expected WAV');
  let rate, channels, size;
  for (let pos=12; pos+8<=b.length;) {
    const n = b.readUInt32LE(pos+4);
    required(pos+8+n<=b.length,'Truncated WAV');
    if (read(pos)==='fmt ') {
      required(n>=16 && b.readUInt16LE(pos+8)===1 && b.readUInt16LE(pos+22)===16,'Expected PCM16 WAV');
      rate=b.readUInt32LE(pos+12); channels=b.readUInt16LE(pos+10);
    }
    if (read(pos)==='data') size=n;
    pos+=8+n+(n%2);
  }
  const duration = size/(rate*channels*2);
  if (tts) required([1,2].includes(channels) && rate>=16000 && rate<=48000 && duration>=3 && duration<=8,'Expected 3–8s mono/stereo 16–48 kHz WAV');
  else required(rate===48000 && channels===2 && (end ? duration>=end && duration<=60 : duration===5),'Expected stereo 48 kHz WAV matching clip duration');
}

function limit(model,kind) {
  if (studio.has(model)) return (kind==='audio'?50:30)*MiB;
  if (model==='comfyui-h3-video-edit' && kind==='image') return 20000000;
  if (kind==='video') return ['comfyui-h3-continue','comfyui-h3-person-swap'].includes(model) ? 40*MiB : 50000000;
  if (model==='seedance-2.5-lowprice') return 30*MiB;
  if (model==='comfyui-h3-selflift-scene') return (kind==='audio' ? 50 : 30)*MiB;
  if (kind==='audio') return (model==='comfyui-h3-audio' ? 12 : 2)*MiB;
  return model.startsWith('comfyui-h3-') && model!=='comfyui-h3-character-swap' ? 20*MiB : 20000000;
}

async function checkImage(file, model, index) {
  const pic=sharp(file.buffer);
  const {format,width:w,height:h,pages,hasAlpha,channels}=await pic.metadata();
  required(['jpeg','png','webp'].includes(format) && !(pages>1),'Expected a static JPEG, PNG or WebP');
  file.mime='image/'+format;
  if (studio.has(model) || model==='comfyui-h3-video-edit') return;
  const square=w===1024 && h===1024;
  const opaque=async()=>!hasAlpha || (await pic.stats()).isOpaque;
  if (model==='comfyui-qwen-2511-tryon')
    required(!hasAlpha && Math.min(w,h)>=256 && Math.max(w,h)<=2048 &&
      (index===0 ? Math.abs(w/h-0.75)<=0.0075 : Math.max(w,h)<=2*Math.min(w,h)), 'Person 3:4 first, garment ≤2:1 second; no alpha, 256–2048px');
  else if (model==='comfyui-character-card')
    required(Math.min(w,h)>=256 && Math.max(w,h)<=4096 && w*h<=4194304 && await opaque(),'Opaque 256–4096px ≤4MP');
  else if (model==='comfyui-anime-to-photo') required(square && channels===3 && !hasAlpha,'RGB 1024×1024');
  else if (model==='comfyui-flux-2-klein-inpaint') {
    required(square && format==='png' && channels===4 && hasAlpha,'RGBA PNG 1024×1024');
    const alpha=await pic.extractChannel('alpha').raw().toBuffer();
    required(alpha.includes(0) && alpha.includes(255),'Mask must contain transparent and opaque areas');
  } else if (model==='comfyui-wan-animate-dance') required(square && format==='png' && await opaque(),'Opaque PNG 1024×1024');
  else if (model.startsWith('comfyui-h3-') && !['comfyui-h3-selflift-scene','comfyui-h3-character-swap'].includes(model))
    required(w===640 && h===360 && format==='png' && channels>=3 && await opaque(),'Opaque RGB(A) PNG 640×360');
}

async function checkVideo(file,model,meta,index,options,probe) {
  const depth=model==='comfyui-depthcrafter';
  required(isSequence(model) || file.buffer.toString('ascii',4,8)==='ftyp' && (depth || model==='comfyui-astra-fi' || file.buffer.toString('ascii',8,12)!=='qt  '),'MP4 required');
  const {width:w,height:h,fps,frames,duration,hasAudio}=await probe(file.buffer,file,{...options,appProbe:true,readFrameRate:true});
  if (isSequence(model)) {
    required(Number.isFinite(duration) && duration>0 && w>0 && h>0,'Unreadable video');
    if (file.buffer.toString('ascii',4,8)==='ftyp') file.mime=file.buffer.toString('ascii',8,12)==='qt  '?'video/quicktime':'video/mp4';
    required(['video/mp4','video/quicktime','video/x-flv','video/mp2t','video/x-msvideo','video/x-ms-wmv','video/x-matroska'].includes(file.mime),'Unsupported video container');
    if (model==='smart-erase') required(Math.max(w,h)<=3840,'Smart Erase: long edge ≤3840');
    return {w,h,duration};
  }
  // Local assets can arrive as application/octet-stream. Upload the probed container, not the generic MIME.
  file.mime=file.buffer.toString('ascii',8,12)==='qt  ' ? 'video/quicktime' : 'video/mp4';
  if (model==='comfyui-astra-fi') {
    required(duration>=5 && duration<=45 && Math.max(w,h)<=1920 && Math.min(w,h)>0 && Math.min(w,h)<=1080 &&
      fps>0 && fps<=60 && fps<meta.frame_rate,'Astra FI: MP4/MOV 5–45s, ≤1920×1080, source ≤60 fps, target > source');
    return;
  }
  if (model==='comfyui-h3-video-edit') {
    required(duration>=meta.duration_seconds,'Video shorter than requested duration');
    return;
  }
  if ('frame_load_cap' in meta) {
    required(meta.skip_first_frames+meta.frame_load_cap<=Math.round(duration*24),'Insufficient video after skipped frames');
    return;
  }
  required(Math.abs(fps-24)<0.001,'24fps required');
  if (depth) required(w*9===h*16 && w<=1280 && h<=720 && duration>=1 && duration<=12,'16:9 ≤1280×720 1–12s');
  else if (model==='comfyui-wan-animate-dance') required(w===512 && h===512 && frames===49,'512×512 49 frames');
  else {
    required(hasAudio,'Audio track required');
    const swap=model==='comfyui-h3-person-swap';
    if (meta.context_enabled && index===(swap?1:0))
      required(Math.min(w,h)>=320 && Math.max(w,h)<=1120 && w*h<=550000 && duration>=4 && duration<=5.4,'Invalid context video (4–5.4s)');
    else required(w===640 && h===360 && Math.abs(duration-(swap?meta.duration_seconds:5))<=0.001,'640×360; check source duration');
  }
}

async function build(request,key,options,io) {
  const {payload,meta,spec,inputs}=prepare(request);
  const {model}=payload;
  const tts=spec.group==='voice';
  for (const [name,list] of Object.entries(inputs)) {
    if (!list.length) continue;
    const kind=name.slice(0,-1), urls=[], maxBytes=limit(model,kind);
    let dimensions, total=0;
    for (const [i,source] of list.entries()) {
      const file=await io.read(source,kind,maxBytes,options);
      if (kind==='image') await checkImage(file,model,i);
      if (kind==='video') {
        const info=await checkVideo(file,model,meta,i,options,io.probe);
        if (model==='drama-script') {
          dimensions ||= info;
          total+=info.duration;
          required(info.duration<=7200 && total<=18000 && info.w===dimensions.w && info.h===dimensions.h,
            'Drama Script: equal dimensions, ≤120 min each and ≤300 min total');
        }
      }
      if (kind==='audio') {
        if (studio.has(model) || model==='comfyui-h3-selflift-scene') {
          required(/^audio\/(mpeg|mp3|x-wav|wav|mp4|aac|flac|ogg|m4a|x-m4a)$/i.test(file.mime),'Unsupported audio format');
          const duration=await io.duration(file.buffer,file,kind,{...options,requiredReferenceStream:true,audioOnly:true});
          required(duration>=(meta.duration_seconds ?? meta.end_time),'Audio shorter than end time');
        } else if (model!=='seedance-2.5-lowprice') {
          pcm(file.buffer,tts,meta.end_time);file.mime='audio/wav';
        }
      }
      const url=await io.upload('data:'+file.mime+';base64,'+file.buffer.toString('base64'),kind,key,
        {...options,maxBytes,cacheVariant:'nz-comfy-apps'});
      required(/^https:\/\//.test(url),'Invalid upload response');
      urls.push(url);
    }
    if (kind==='image') payload.images=urls;
    else if (kind==='video') meta.video_url=urls;
    else meta[tts || model==='seedance-2.5-lowprice'?'audio_urls':'audio_url']=urls;
  }
  if (Object.keys(meta).length) payload.metadata=meta;
  return {payload,model,taskType:spec.kind};
}
module.exports={apps,prepare,build,image,audio,video};
