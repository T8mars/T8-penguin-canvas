import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import {createRequire} from 'node:module';
import * as client from '../src/services/generation.ts';
import {apps, appDefaults, type ComfyAppRequest} from '../src/utils/nzComfyApps.ts';
import {inferRunRecoveryDescriptor} from '../src/utils/runRecovery.ts';

const require=createRequire(import.meta.url);
const audio=(length=5)=>{
  const bytes=length*48000*4,b=Buffer.alloc(44+bytes);
  b.write('RIFF');b.writeUInt32LE(bytes+36,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(48000,24);
  b.writeUInt32LE(192000,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(bytes,40);
  return 'data:audio/wav;base64,'+b.toString('base64');
};
async function png(width:number,height:number,mask=false){
  const img=sharp({create:{width,height,channels:3,background:'blue'}});
  if(mask)img.ensureAlpha().composite([{input:Buffer.from('<svg width="60" height="60"><circle cx="30" cy="30" r="15"/></svg>'),blend:'dest-out'}]);
  return 'data:image/png;base64,'+(await img.png().toBuffer()).toString('base64');
}
test('27 production client → proxy → provider round trips, ordered uploads and GET-only recovery',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'t8-nz-apps-'));
  const cfg=require('../backend/src/config.js');
  const files={SETTINGS_FILE:cfg.SETTINGS_FILE,OUTPUT_DIR:cfg.OUTPUT_DIR};
  cfg.SETTINGS_FILE=path.join(dir,'settings.json');cfg.OUTPUT_DIR=dir;
  fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'fixture-nz'}));
  const provider=require('../backend/src/providers/seedanceNz.js');
  const recovery=require('../backend/src/services/runRecovery.js');
  const originals:Record<string,any>={};
  const sent:any[]=[], polls:string[]=[];
  let upload=0;
  const transport=async(url:string,init:any)=>{
    assert.equal(init.headers.Authorization,'Bearer fixture-nz');
    const u=new URL(url);assert.equal(u.origin,'https://api.seedance.nz');
    if(u.pathname==='/v1/audio/speech'){
      assert.deepEqual(JSON.parse(init.body),{model:'qwen-audio-4-tts',input:'hello',speed:1,response_format:'wav'});
      const bytes=Buffer.from(audio(1).split(',')[1],'base64');
      bytes.writeUInt32LE(0x7fffffbf,4);bytes.writeUInt32LE(0x7fffff9b,40);
      return new Response(bytes,{headers:{'content-type':'audio/wav'}});
    }
    if(u.pathname==='/v1/audio/transcriptions'){
      assert.equal(init.body.get('model'),'qwen-audio-4-asr');
      assert.equal(init.body.get('response_format'),'json');
      return Response.json({text:'hello'});
    }
    if(!init.method || init.method==='GET'){
      const model=sent[Number(u.pathname.split('/').pop()!.split('_')[1])].model;
      polls.push(model);
      assert.equal(u.pathname.split('/')[2],apps[model].kind);
      if(model==='drama-script')return Response.json({data:{model,status:'SUCCESS',result_text:'Scene one'}});
      if(model==='comfyui-yue2-v2')return Response.json({data:{model,status:'SUCCESS',result_url:'https://example.test/song.flac'}});
      return Response.json({model,status:'RUNNING',progress:20});
    }
    if(u.pathname==='/v1/files/upload')return Response.json({url:'https://example.test/input/'+(++upload)});
    const body=JSON.parse(init.body);
    assert.equal(u.pathname,'/v1/'+apps[body.model].kind+'/generations');
    sent.push(body);
    return Response.json({task_id:'fixture_'+(sent.length-1)});
  };
  for(const name of ['submitImageTask','queryImageTask','submitDec06VideoTask','queryDec06VideoTask','submitAudioTask','queryAudioTask','transcribeAudio','qwen4Speech']){
    originals[name]=provider[name];provider[name]=(input:any,key:string,opts:any)=>originals[name](input,key,{...opts,fetchImpl:transport,uploadIntervalMs:0,uploadCacheTtlMs:0,seedance25DurationProbe:()=>input.params?.duration_seconds ?? 5,
      fashVsrProbe:()=>input.model==='comfyui-wan-animate-dance'?{width:512,height:512,fps:24,duration:49/24,frames:49}:{width:640,height:360,fps:24,duration:5,hasAudio:true,frames:120}});
  }
  const remote=require('../backend/src/utils/safeRemoteMediaFetch.js');
  const originalDownload=remote.safeRemoteMediaFetch;
  // A complete 100 ms, 8 kHz mono FLAC of silence, not a provider result.
  const flac=Buffer.from('ZkxhQwAAACICQAJAAAALAAAMAfQA8AAAAyBq0A9H2K1PEgBbIrLKpI94hAAADgYAAABmZm1wZWcAAAAA//gkCADKAAAAznb/+GQIAd/lAAAAzwo=','base64');
  remote.safeRemoteMediaFetch=async(url:string,options:any)=>{
    assert.equal(options.trustedProviderOutput,true);
    assert.equal(url,'https://example.test/song.flac');
    return {buffer:flac,contentType:'audio/flac',url};
  };
  t.after(()=>{remote.safeRemoteMediaFetch=originalDownload;});
  const app=express();app.use(express.json({limit:'8mb'}));app.use('/api/proxy',require('../backend/src/routes/proxy.js'));
  const server=await new Promise<any>(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const http=globalThis.fetch;
  globalThis.fetch=(input,init)=>{
    assert.ok(String(input).startsWith('/api/proxy/'));
    if(String(input).includes('/audio/seed-audio/status/'))
      assert.equal(new URL(String(input),'http://localhost').searchParams.get('model'),sent.at(-1).model);
    return http('http://127.0.0.1:'+server.address().port+input,init);
  };
  t.after(()=>{globalThis.fetch=http;server.close();Object.assign(cfg,files);Object.assign(provider,originals);fs.rmSync(dir,{recursive:true,force:true});});
  const voice=await client.submitQwen4Speech({model:'qwen-audio-4-tts',input:'hello',speed:1,response_format:'wav'});
  assert.deepEqual(fs.readFileSync(path.join(dir,path.basename(voice.audioUrl))),Buffer.from(audio(1).split(',')[1],'base64'));
  const text=await client.transcribeWhisper({model:'qwen-audio-4-asr',audioUrl:audio(1),responseFormat:'json'});
  assert.equal(text.text,'hello');
  const wide=await png(640,360),square=await png(1024,1024),portrait=await png(768,1024),mask=await png(1024,1024,true);
  const video='data:video/mp4;base64,'+Buffer.from('0000ftypisom').toString('base64');
  for (const [model,spec] of Object.entries(apps)){
    const images=model==='comfyui-qwen-2511-tryon'?[portrait,square]:model.includes('inpaint')?[mask]:
      Array(spec.inputs.images?.[0]||0).fill(model.startsWith('comfyui-h3-')?wide:square);
    const req:ComfyAppRequest={model,images,audios:Array(spec.inputs.audios?.[0]||0).fill(audio(Number(appDefaults(spec).duration_seconds || 5))),
      videos:Array(spec.inputs.videos?.[0]||0).fill(video),params:appDefaults(spec),...(Number(spec.prompt)>0?{prompt:'hello'}:{})};
    const kind=spec.kind;
    const submit=kind==='image'?client.submitSeedreamNz:kind==='video'?client.submitDec06Video:client.submitSeedanceNzAudio;
    const task=(await submit(req)).taskId!;
    assert.ok(task,model);
    const body=sent.at(-1);assert.equal(body.model,model);
    if(images.length)assert.equal(body.images.length,images.length);
    if(req.audios.length)assert.equal(body.metadata[kind==='audio'?'audio_urls':'audio_url'].length,req.audios.length);
    if(req.videos.length)assert.equal(body.metadata.video_url.length,req.videos.length);
    if(!spec.prompt)assert.equal(body.prompt,undefined);
    const descriptor=recovery.normalizeRunRecoveryDescriptor(inferRunRecoveryDescriptor({provider:'seedance-nz',taskId:task,model}));
    assert.ok(descriptor,model);
    const get=recovery.recoveryRequest('http://127.0.0.1',descriptor);
    assert.equal(get.options.method,'GET');
    assert.equal(new URL(get.url).searchParams.get('model'),model);
    if(kind==='image')await client.querySeedreamNz(task,{},model as keyof typeof import('../backend/src/shared/nzComfyApps.json'));
    else if(kind==='video') {
      const result=await client.queryDec06Video(task,model);
      if(model==='drama-script') assert.equal(result.resultText,'Scene one');
    }
    else {
      const result=await client.querySeedanceNzAudio(task,{},{model});
      if(model==='comfyui-yue2-v2'){
        assert.equal(result.status,'succeeded');
        assert.match(result.audioUrl!,/\.flac$/);
        assert.deepEqual(fs.readFileSync(path.join(dir,path.basename(result.audioUrl!))),flac);
      }
    }
  }
  assert.deepEqual(sent.map(b=>b.model),Object.keys(apps));
  assert.deepEqual(polls,Object.keys(apps));
});

test('H3 person swap: source first, optional previous clip second, one submission on rejection',async()=>{
  const provider=require('../backend/src/providers/seedanceNz.js');
  const model='comfyui-h3-person-swap';
  const clip=(tag:string)=>'data:application/octet-stream;base64,'+Buffer.from('0000ftypisom'+tag).toString('base64');
  const req={model,prompt:'Keep the movements of the source performer.',images:[await png(640,360)],
    videos:[clip('first'),clip('second')],params:{context_enabled:true}};
  const uploads:string[]=[];
  let posts=0, audio=true, sourceDuration=5;
  const opts={uploadIntervalMs:0,uploadCacheTtlMs:0,
    fashVsrProbe:(buffer:Buffer)=>({width:640,height:360,fps:24,hasAudio:audio,frames:120,
      duration:buffer.toString().endsWith('second')?4.25:sourceDuration}),
    fetchImpl:async(url:string,init:any)=>{
      assert.equal(init.method,'POST');
      if(url.endsWith('/v1/files/upload')){
        const file=init.body.get('file');
        const slot=file.type==='image/png'?'ref.png':Buffer.from(await file.arrayBuffer()).toString().slice(12)+'.mp4';
        uploads.push(file.type);
        return Response.json({url:'https://example.test/'+slot});
      }
      posts++;
      assert.equal(url,'https://api.seedance.nz/v1/video/generations');
      assert.deepEqual(JSON.parse(init.body),{model,prompt:req.prompt,images:['https://example.test/ref.png'],
        metadata:{video_url:['https://example.test/first.mp4','https://example.test/second.mp4'],
          context_enabled:true,source_compression:'0.5MP',duration_seconds:5,resolution:'0.5MP'}});
      return Response.json({code:'invalid_parameter',message:'Use an MP4 file up to 40 MiB',data:{}},{status:400});
    }};
  await assert.rejects(provider.submitDec06VideoTask(req,'fixture-nz',opts),
    {status:400,code:'NZ_H3_MP4_REJECTED',upstreamCode:'invalid_parameter'});
  assert.deepEqual(uploads,['image/png','video/mp4','video/mp4']);
  assert.equal(posts,1);
  audio=false;
  await assert.rejects(provider.submitDec06VideoTask(req,'fixture-nz',opts),/Audio track required/);
  audio=true;
  await assert.rejects(provider.submitDec06VideoTask({...req,videos:req.videos.slice().reverse()},'fixture-nz',opts),/source duration/);
  sourceDuration=119/24;
  await assert.rejects(provider.submitDec06VideoTask(req,'fixture-nz',opts),/source duration/);
  assert.equal(posts,1);
  sourceDuration=5;
  const continuation={...req,model:'comfyui-h3-continue',videos:req.videos.slice().reverse()};
  const checkContinue={...opts,fetchImpl:async(url:string,init:any)=>{
    if(url.endsWith('/v1/files/upload'))return opts.fetchImpl(url,init);
    const body=JSON.parse(init.body);
    assert.deepEqual(body.metadata.video_url,['https://example.test/second.mp4','https://example.test/first.mp4']);
    assert.equal(body.model,continuation.model);
    posts++;
    return Response.json({code:'invalid_parameter',message:'Use an MP4 file up to 40 MiB'},{status:400});
  }};
  await assert.rejects(provider.submitDec06VideoTask(continuation,'fixture-nz',checkContinue),
    {status:400,code:'NZ_H3_MP4_REJECTED'});
  assert.equal(posts,2);
});
