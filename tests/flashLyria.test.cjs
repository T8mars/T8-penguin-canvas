'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const provider = require('../backend/src/providers/seedanceNz');
const { buildVideo, contract: { sd, lyria4 } } = require('../backend/src/providers/dec19Media');
const { recoveryRequest } = require('../backend/src/services/runRecovery');
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority');
const flash = {model:sd.flashLowprice,prompt:'A windmill'};
const music = {model:lyria4.model,prompt:'Instrumental jazz'};
const transport = () => {
  const uploads = [];
  return { uploads, uploadCacheTtlMs:0, uploadIntervalMs:0, fetchImpl:async(url,req)=>{
    assert.ok(url.endsWith('/v1/files/upload'));
    const link = 'https://example.test/' + uploads.length + '-' + req.body.get('file').type.split('/')[1];
    uploads.push(link);
    return Response.json({url:link});
  }};
};

test('Flash LowPrice allows prompt-only and ordered references, never standard mode fields', () => {
  assert.deepEqual(buildVideo({...flash,sd26Task:'edit',seed:10,return_last_frame:true,generate_audio:true}).payload,
    {...flash, seconds:'5', metadata:{resolution:'720p',ratio:'16:9'}});
  for (const bad of [{seconds:-1},{seconds:3},{seconds:31},{seconds:4.1},{prompt:' '},{prompt:'🚀'.repeat(15001)},
    {resolution:'4k'},{ratio:'adaptive'}]) assert.throws(()=>buildVideo({...flash,...bad}));
  for (const [kind,cap] of [['images',10],['videos',5],['audios',5]]) {
    const refs=Array(cap).fill('ref');
    buildVideo({...flash,[kind]:refs});
    assert.throws(()=>buildVideo({...flash,[kind]:[...refs,'extra']}),/count/);
  }
});

test('Flash references use legacy arrays, not standard content or old LowPrice durations',async()=>{
  const opts=transport();
  const png='data:image/png;base64,'+(await require('sharp')({create:{width:128,height:128,channels:3,background:'green'}}).png().toBuffer()).toString('base64');
  const video='data:video/mp4;base64,AAAAHGZ0eXBpc29tAAAAAGlzb20=';
  const audio='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAAAA';
  const req={...flash,images:[png,png],videos:[video],audios:[audio],seconds:30,resolution:'1080p',ratio:'9:16'};
  const {payload}=await provider.buildDec06VideoPayload(req,'fixture',{...opts,seedance25DurationProbe:()=>assert.fail('unexpected duration limit')});
  assert.deepEqual(payload,{...flash,seconds:'30',images:opts.uploads.slice(0,2),
    metadata:{resolution:'1080p',ratio:'9:16',video_url:[opts.uploads[2]],audio_urls:[opts.uploads[3]]}});
});

test('Lyria 4 uses only prompt and one optional HTTPS instrumental track',async()=>{
  const opts=transport(), build=data=>provider.buildAudioPayload({...music,...data},'fixture',opts);
  assert.deepEqual((await build({version:'lyria-3.5',lyrics:'stale',seed:5,bpm:100})).payload,music);
  const url='https://cdn.example.org/piano.mp3';
  assert.deepEqual((await build({audioUrls:[url]})).payload,{...music,metadata:{audio_urls:[url]}});
  await build({prompt:'🎵'.repeat(5000)});
  for (const bad of [{prompt:'  '},{prompt:'🎵'.repeat(5001)},{audioUrls:[url,url]},{audioUrls:['http://cdn.example.org/a.mp3']},
    {audioUrls:['https://127.0.0.1/a.mp3']},{audioUrls:['https://user@example.org/a.mp3']},
    {audioUrls:['data:audio/wav;base64,T2dnUw==']},{audioUrls:['data:audio/wav;base64,'+Buffer.alloc(10*1024*1024+1).toString('base64')]}])
    await assert.rejects(build(bad));
  assert.equal(opts.uploads.length,0);
});

test('Lyria validates duration before upload, checks upload URL and restores the original job by GET',async()=>{
  const opts=transport(), wav='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAAAA';
  const build=(seconds,other={})=>provider.buildAudioPayload({...music,audioUrls:[wav]},'fixture',{...opts,seedance25DurationProbe:()=>seconds,...other});
  for(const n of [2.9,300.1])await assert.rejects(build(n),{code:'LYRIA_DURATION'});
  assert.equal(opts.uploads.length,0);
  for(const n of [3,300])assert.deepEqual((await build(n)).payload.metadata.audio_urls,[opts.uploads.at(-1)]);
  await assert.rejects(build(3,{fetchImpl:async()=>Response.json({url:'http://example.org/a.wav'})}));
  for(const [kind,model] of [['media-dec06',flash.model],['seed-audio',music.model]]){
    const q=recoveryRequest('http://localhost',{kind,model,taskId:'only/this'});
    assert.equal(q.options.method,'GET');
    assert.ok(q.url.endsWith('/status/only%2Fthis?model='+encodeURIComponent(model)),q.url);
  }
  const identity=lyriaModel=>providerDeclarationForNode({type:'audio',data:{audioProviderMode:'lyria',lyriaModel}});
  assert.deepEqual(identity(music.model),{provider:'seedance-nz',model:music.model});
  assert.equal(identity(undefined).model,'flowmusic');
});
