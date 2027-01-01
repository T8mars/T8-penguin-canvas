'use strict';

const contract = require('../shared/dec06MediaContract.json');
const current = require('../shared/dec16MediaContract.json');
const dec19 = require('./dec19Media');
const dec18 = require('../shared/dec18MediaContract.json');
const { relay, ben } = require('../shared/relayBenContract.json');
const I = contract.image;
const V = contract.video;
const imageModels = [I.rmbg, I.kandinsky, I.wonder, I.flux, I.recraft, ben.model, current.ideogram.model];
const kling45Models = [current.kling.text, current.kling.image, current.kling.draft];
const videoModels = ['comfyui-astra-fi', 'smart-erase', V.flash, ...V.vivix, ...V.pixverse, relay.model, V.ltxSubtitle.model, V.flux31.model,
  current.pixverse.model, current.segment.model, ...kling45Models, dec18.muse.video, dec18.erase.model, ...dec19.videoModels, ...require('./nzComfyApps').video];
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
const list = (value, label) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) fail(`${label} must be an ordered list of media references`);
  return value.map(item => item.trim());
};
const choice = (value, choices, fallback, field) => {
  const selected = value ?? fallback;
  if (!choices.includes(selected)) fail(`Unsupported ${field}`);
  return selected;
};
const integer = (value, min, max, field) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(`${field} must be an integer from ${min} to ${max}`);
  return value;
};
const prompt = (value, minimum, maximum) => {
  if (value != null && typeof value !== 'string') fail('Prompt must be text');
  const result = String(value ?? '').trim();
  const length = [...result].length;
  if (length < minimum || length > maximum) fail(`Prompt length must be ${minimum}–${maximum} characters`);
  return result;
};
const setting = (r, key) => r[key] ?? r.metadata?.[key];

function buildImage(r) {
  const model = r.model;
  if (!imageModels.includes(model)) fail('Unsupported image model');
  const images = list(r.images, 'images');
  if (r.n != null && r.n !== 1) fail('Only one image is returned');
  const payload = { model };
  if (model === current.ideogram.model) {
    const spec = current.ideogram;
    if (images.length > spec.maxImages) fail('Ideogram 4.6 accepts at most 6 reference images');
    payload.prompt = prompt(r.prompt, 1, Infinity);
    payload.metadata = {
      ratio: choice(r.aspect_ratio ?? setting(r, 'ratio'), spec.ratios, '3:4', 'ratio'),
      resolution: choice(setting(r, 'resolution')?.toLowerCase?.(), spec.resolutions, '1k', 'resolution'),
    };
  } else if (model === I.wonder) {
    if (images.length !== 1) fail('Wonder 3.5 requires exactly one source image');
    payload.metadata = { resolution: choice(setting(r, 'resolution'), I.wonderLimits.resolutions, '2k', 'resolution') };
  } else if (model === ben.model) {
    if (images.length !== 1) fail('BEN3 requires exactly one source image');
    if (Object.keys(r).some(key => !['model', 'images'].includes(key) && r[key] != null)) fail('BEN3 only accepts a source image');
  } else if (model === I.rmbg || model === I.kandinsky) {
    if (images.length !== 1) fail('Exactly one source image is required');
    if (model === I.rmbg) {
      const subject = prompt(r.prompt, 0, 300);
      if (subject) payload.prompt = subject;
    } else payload.metadata = { resolution: choice(setting(r, 'resolution')?.toLowerCase?.(), I.kandinskyResolutions, '2k', 'resolution') };
  } else {
    payload.prompt = prompt(r.prompt, 1, 10000);
    const ratio = r.aspect_ratio ?? r.size;
    if (r.aspect_ratio != null && r.size != null && r.aspect_ratio !== r.size) fail('Aspect ratio and size do not match');
    payload.aspect_ratio = choice(ratio, model === I.flux ? I.fluxRatios : I.recraftRatios, '1:1', 'aspect_ratio');
    if (setting(r, 'negative_prompt')) fail('Negative prompts are not supported');
    if (model === I.flux) {
      if (images.length > 10) fail('FLUX 3.1 accepts at most 10 source images');
      payload.resolution = choice(setting(r, 'resolution')?.toUpperCase?.(), I.fluxResolutions, '1K', 'resolution');
      payload.quality = choice(setting(r, 'quality'), ['low', 'high'], 'high', 'quality');
      payload.output_format = choice(setting(r, 'output_format'), ['jpeg', 'png'], 'jpeg', 'output_format');
      const seed = setting(r, 'seed');
      if (seed != null) payload.seed = integer(seed, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'seed');
    } else if (images.length || ['resolution', 'quality', 'output_format', 'seed'].some(key => setting(r, key) != null)) {
      fail('Recraft V2 only accepts a prompt and aspect ratio');
    }
  }
  return { payload, model, images, taskType: images.length ? 'i2i' : 't2i' };
}

function buildVideo(r) {
  const model = r.model;
  if (!videoModels.includes(model)) fail('Unsupported video model');
  const images = list(r.images, 'images');
  const videoInput = r.videos ?? r.metadata?.video_url;
  const videos = list(model === dec18.erase.model && typeof videoInput === 'string' ? [videoInput] : videoInput, 'video_url');
  const audios = list(r.audios ?? r.metadata?.audio_urls, 'audio_urls');
  const payload = { model, metadata: {} };
  const { pixverse, kling, segment } = current;
  const acceptsOnly = (fields, metaKeys) => {
    if (Object.keys(r).some(key => !['model', 'videos', 'images', 'audios', 'metadata', ...fields].includes(key) && r[key] != null)
      || Object.keys(r.metadata ?? {}).some(key => !metaKeys.includes(key))) fail('This model does not accept the supplied options');
  };
  const bool = (key) => {
    const value = setting(r, key);
    if (value != null && typeof value !== 'boolean') fail(`${key} must be boolean`);
    return value ?? false;
  };
  if (model === dec18.muse.video) {
    const m = dec18.muse;
    acceptsOnly(['prompt', 'seconds', 'duration', 'resolution', 'ratio', 'generation_type', 'audio', 'n'],
      ['duration', 'resolution', 'ratio', 'generation_type', 'audio']);
    if (videos.length || audios.length || images.length > m.maxImages || r.n != null && r.n !== 1
      || setting(r, 'audio') != null && setting(r, 'audio') !== true) fail('Muse Video 2 accepts at most 10 images and returns one video with audio');
    const mode = choice(setting(r, 'generation_type'), m.videoModes, 'auto', 'generation_type');
    if (mode === 'frame' && images.length !== 1 || mode === 'reference' && !images.length) fail('Muse Video 2 frame requires exactly one image; reference requires one or more');
    return { payload: { model, prompt: prompt(r.prompt, 1, Infinity),
      duration: integer(setting(r, 'duration') ?? r.seconds ?? 10, m.minSeconds, m.maxSeconds, 'duration'),
      resolution: choice(setting(r, 'resolution'), ['720p'], '720p', 'resolution'), audio: true,
      size: choice(setting(r, 'ratio'), m.ratios, 'auto', 'ratio'), ...(mode !== 'auto' ? { generation_type: mode } : {}),
    }, model, images, videos, audios, taskType: !images.length ? 't2v' : mode === 'reference' ? 'r2v' : 'i2v' };
  }
  if (model === dec18.erase.model) {
    const e = dec18.erase;
    const keys = ['mode', 'erase_type', 'encode_mode'];
    acceptsOnly(keys, [...keys, 'video_url']);
    if (videos.length !== 1 || images.length || audios.length) fail('Subtitle erase requires exactly one source video');
    const mode = choice(setting(r, 'mode'), e.modes, 'standard', 'mode');
    payload.metadata.mode = mode;
    if (mode === 'high_precision') {
      payload.metadata.erase_type = choice(setting(r, 'erase_type'), e.eraseTypes, 'subtitle', 'erase_type');
      payload.metadata.encode_mode = choice(setting(r, 'encode_mode'), e.encodes, 'size', 'encode_mode');
    } else if (setting(r, 'erase_type') != null || setting(r, 'encode_mode') != null) fail('Standard mode does not accept erase_type or encode_mode');
    return { payload, model, images, videos, audios, taskType: 'v2v' };
  }
  if (model === segment.model) {
    acceptsOnly([], ['video_url']);
    if (videos.length !== 1 || images.length || audios.length) fail('视频分割只接受一个不超过 120 秒的 MP4/MOV');
    return { payload, model, images, videos, audios, taskType: 'v2v' };
  }
  if (model === pixverse.model) {
    const keys = ['generation_type', 'ratio', 'resolution', 'generate_audio', 'nsfw_check'];
    acceptsOnly(['prompt', 'seconds', ...keys], [...keys, 'video_url', 'audio_urls']);
    const inferred = videos.length || audios.length || images.length > 1 ? 'reference' : images.length ? 'frame' : 'text';
    const mode = choice(setting(r, 'generation_type'), pixverse.modes, inferred, 'generation_type');
    if (images.length > pixverse.maxImages || videos.length > pixverse.maxVideos || audios.length > pixverse.maxAudios
      || mode === 'text' && (images.length || videos.length || audios.length)
      || mode === 'frame' && (images.length !== 1 || videos.length || audios.length)
      || mode === 'reference' && !(images.length || videos.length)) fail('PixVerse V7 模式与素材不匹配：首帧需一张图，混合参考至少需一张图或一段视频');
    const text = prompt(r.prompt, mode === 'frame' ? 0 : 1, pixverse.maxPrompt);
    if (text) payload.prompt = text;
    payload.seconds = String(integer(r.seconds ?? 5, pixverse.minSeconds, pixverse.maxSeconds, 'seconds'));
    payload.metadata.generation_type = mode;
    payload.metadata.resolution = choice(setting(r, 'resolution'), pixverse.resolutions, '720p', 'resolution');
    if (mode === 'text') payload.metadata.ratio = choice(setting(r, 'ratio'), pixverse.ratios, '16:9', 'ratio');
    if (mode === 'reference') payload.metadata.ratio = choice(setting(r, 'ratio'), ['auto', ...pixverse.ratios], 'auto', 'ratio');
    payload.metadata.generate_audio = bool('generate_audio');
    payload.metadata.nsfw_check = bool('nsfw_check');
    return { payload, model, images, videos, audios, taskType: ({ text: 't2v', frame: 'i2v', reference: 'r2v' })[mode] };
  }
  if (kling45Models.includes(model)) {
    if (videos.length || audios.length) fail('Kling 4.5 Preview 不接受视频或音频输入');
    if (model === kling.draft) {
      acceptsOnly(['draft_task_id'], ['draft_task_id']);
      const draftId = setting(r, 'draft_task_id');
      if (images.length || typeof draftId !== 'string' || !/^task_[A-Za-z0-9_-]{1,150}$/.test(draftId)) fail('请输入本人 Kling 4.5 Preview 480p 样片任务 ID');
      payload.metadata.draft_task_id = draftId;
      return { payload, model, images, videos, audios, taskType: 'draft-to-video' };
    }
    const i2v = model === kling.image;
    const mode = i2v ? choice(setting(r,'generation_type'), kling.modes, 'frame', 'generation_type') : null;
    const reference = mode === 'reference';
    const keys = ['resolution', ...(i2v ? ['generation_type'] : []), ...(!i2v || reference ? ['ratio'] : [])];
    acceptsOnly(['prompt', 'seconds', ...keys], keys);
    if (reference && (images.length < 1 || images.length > kling.maxReferences)) fail('Kling 4.5 多图参考需 1–9 张图片');
    if (!reference && (i2v ? images.length < 1 || images.length > 2 : images.length)) fail(i2v ? 'Kling 4.5 需要首帧，第二张可作为尾帧' : 'Kling 4.5 文生视频不接受参考图');
    const text = prompt(r.prompt, 1, 52000);
    if (reference) {
      for (const [,index] of text.matchAll(/(?:图|\bImage)\s*(\d+)/gi)) {
        if (Number(index) < 1 || Number(index) > images.length) fail('Kling 4.5 参考图编号超出已连接的图片数量');
      }
    }
    const ascii = [...text].filter(character => /^[\x00-\x7F]$/.test(character)).length;
    if (ascii / 52000 + ([...text].length - ascii) / 22000 > 1) fail('Kling 4.5 Preview 提示词超出混合字符长度上限');
    if (text) payload.prompt = text;
    payload.seconds = String(integer(r.seconds ?? 5, kling.minSeconds, kling.maxSeconds, 'seconds'));
    payload.metadata.resolution = choice(setting(r, 'resolution'), kling.resolutions, '1080p', 'resolution');
    if (i2v) payload.metadata.generation_type = mode;
    if (!i2v || reference) payload.metadata.ratio = choice(setting(r, 'ratio'), kling.ratios, '16:9', 'ratio');
    return { payload, model, images, videos, audios, taskType: i2v ? 'i2v' : 't2v' };
  }
  if (model === V.ltxSubtitle.model) {
    if (videos.length !== 1 || images.length || audios.length) fail('LTX subtitle removal requires exactly one source video (5–20 seconds)');
    if (Object.keys(r).some(key => !['model', 'videos', 'images', 'audios', 'metadata'].includes(key) && r[key] != null)
      || Object.keys(r.metadata ?? {}).some(key => key !== 'video_url')) fail('LTX subtitle removal only accepts a source video');
    return { payload, model, images, videos, audios, taskType: 'v2v' };
  }
  if (model === V.flux31.model) {
    const spec = V.flux31;
    const count = images.length + videos.length + audios.length;
    if (count > spec.maxReferences) fail('FLUX 3.1 accepts at most 8 references in total');
    const inferred = videos.length || audios.length || images.length > 1 ? 'reference' : images.length ? 'frame' : 'text';
    const mode = choice(setting(r, 'generation_type'), spec.modes, inferred, 'generation_type');
    if (mode === 'text' && count || mode === 'frame' && (images.length !== 1 || count !== 1) || mode === 'reference' && !count) {
      fail('FLUX 3.1 text uses no references, frame needs one image, and reference needs at least one asset');
    }
    if (['seed', 'negative_prompt', 'last_frame', 'last_frame_url', 'end_image', 'end_image_url', 'draft', 'draft_cache', 'safety_tolerance']
      .some(key => setting(r, key) != null) || (setting(r, 'generate_audio') != null && setting(r, 'generate_audio') !== true)) {
      fail('FLUX 3.1 always generates audio and does not support seed, negative prompt, end frame or legacy draft options');
    }
    payload.prompt = prompt(r.prompt, 1, spec.maxPrompt);
    payload.seconds = String(integer(r.seconds ?? spec.minSeconds, spec.minSeconds, spec.maxSeconds, 'seconds'));
    payload.metadata.generation_type = mode;
    payload.metadata.resolution = choice(setting(r, 'resolution'), spec.resolutions, '720p', 'resolution');
    payload.metadata.quality = choice(setting(r, 'quality'), spec.qualities, 'high', 'quality');
    if (setting(r, 'ratio') != null) payload.metadata.ratio = choice(setting(r, 'ratio'), spec.ratios, '16:9', 'ratio');
    return { payload, model, images, videos, audios, taskType: ({ text: 't2v', frame: 'i2v', reference: 'r2v' })[mode] };
  }
  if (model === relay.model) {
    if (videos.length !== 1 || images.length || audios.length) fail('RelayVSR requires exactly one MP4 or MOV');
    if (Object.keys(r).some(key => !['model', 'videos', 'images', 'audios', 'detail', 'metadata'].includes(key) && r[key] != null)
       || Object.keys(r.metadata ?? {}).some(key => !['video_url', 'detail'].includes(key))) fail('RelayVSR only accepts a source video and detail strength');
    const detail = setting(r, 'detail');
    if (detail != null) {
      if (typeof detail !== 'number' || !Number.isFinite(detail) || detail < relay.detail.min || detail > relay.detail.max) fail('RelayVSR detail must be a number from 0.5 to 1');
      payload.metadata.detail = detail;
    }
    return { payload, model, images, videos, audios, taskType: 'upscale' };
  }
  if (model === V.flash) {
    if (videos.length !== 1 || images.length || audios.length) fail('FlashVSR+ requires exactly one MP4 or MOV');
    return { payload, model, images, videos, audios, taskType: 'upscale' };
  }
  if (typeof r.prompt !== 'string' || !r.prompt.trim()) fail('Prompt is required');
  payload.prompt = r.prompt.trim();
  if (V.vivix.includes(model)) {
    if (images.length > 8 || videos.length > 4 || audios.length > 4) fail('Vivix accepts up to 8 images, 4 videos and 4 audio clips');
    const inferred = videos.length || audios.length || images.length > 2 ? 'reference' : images.length ? 'frame' : 'text';
    const mode = choice(setting(r, 'generation_type'), ['text', 'frame', 'reference'], inferred, 'generation_type');
    if (mode === 'text' && (images.length || videos.length || audios.length)
      || mode === 'frame' && (!images.length || images.length > 2 || videos.length || audios.length)
      || mode === 'reference' && !(images.length || videos.length || audios.length)) fail('Vivix mode and reference types do not match');
    payload.seconds = String(integer(r.seconds ?? 5, 5, 15, 'seconds'));
    payload.metadata.generation_type = mode;
    payload.metadata.resolution = choice(setting(r, 'resolution'), V.vivixResolutions, '720p', 'resolution');
    if (setting(r, 'ratio') != null) payload.metadata.ratio = choice(setting(r, 'ratio'), V.vivixRatios, '16:9', 'ratio');
    if (setting(r, 'peMode') != null) payload.metadata.peMode = choice(setting(r, 'peMode'), ['standard', 'enhanced'], 'standard', 'peMode');
    if (setting(r, 'seed') != null) payload.metadata.seed = integer(setting(r, 'seed'), 0, 2147483647, 'seed');
    return { payload, model, images, videos, audios, taskType: ({ text: 't2v', frame: 'i2v', reference: 'r2v' })[mode] };
  }
  const i2v = model.endsWith('-i2v');
  if (videos.length || audios.length || images.length !== (i2v ? 1 : 0)) fail(i2v ? 'PixVerse I2V requires one source image' : 'PixVerse T2V accepts only text');
  payload.seconds = String(integer(r.seconds ?? 5, 1, 15, 'seconds'));
  payload.metadata.resolution = choice(setting(r, 'resolution'), V.pixverseResolutions, '720p', 'resolution');
  const generateAudio = setting(r, 'generate_audio');
  if (generateAudio != null && typeof generateAudio !== 'boolean') fail('generate_audio must be boolean');
  payload.metadata.generate_audio = generateAudio ?? true;
  if (!i2v) payload.metadata.ratio = choice(setting(r, 'ratio'), V.pixverseRatios, '16:9', 'ratio');
  return { payload, model, images, videos, audios, taskType: i2v ? 'i2v' : 't2v' };
}

function validateRelayProbe({ width, height, duration, fps }) {
  const long = Math.max(width, height), short = Math.min(width, height);
  if (!(short > 0 && long <= relay.longEdgeLimit && duration > 0 && duration <= relay.maxSeconds && fps > 0 && fps <= relay.maxFps)) {
    fail('RelayVSR requires positive dimensions, long edge ≤1920 pixels, duration ≤60 seconds and frame rate ≤30 fps');
  }
  const limit = relay.documentedLimits.find(row => row.width === long && row.height === short && row.fps === Math.round(fps));
  if (limit && duration > limit.seconds) fail(`RelayVSR limit for ${width}×${height} at ${limit.fps} fps is ${limit.seconds} seconds`);
}

function transcriptionOptions(r, format) {
  const language = r.language ?? '';
  if (typeof language !== 'string' || language && !/^[a-z]{2}$/.test(language)) fail('Unsupported language code');
  const timestamps = r.timestampGranularities ?? [];
  if (!Array.isArray(timestamps) || timestamps.some(v => !['word', 'segment'].includes(v))) fail('Unsupported timestamp granularity');
  if (r.diarize != null && typeof r.diarize !== 'boolean') fail('diarize must be boolean');
  if (!['json', 'verbose_json'].includes(format) || format !== 'verbose_json' && (timestamps.length || r.diarize)) fail('MAI timestamps and diarization require verbose_json');
  return { language, timestamps: [...new Set(timestamps)], diarize: r.diarize === true };
}

module.exports = { contract, current, dec18, kling45Models, relay, ben, imageModels, videoModels, buildImage, buildVideo, validateRelayProbe, transcriptionOptions };
