'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const provider=require('../backend/src/providers/seedanceNz');
const {contract,sdModels,buildVideo,buildTts,buildDecision,decisionResult}=require('../backend/src/providers/dec19Media');
const {sd,magi,asr,tts,decision}=contract;
const fixture = {prompt:'A cup',seconds:4};
test('all fourteen SD2.6 request profiles match the reference node independently',()=>{
 a.equal(new Set(sdModels).size,14);
 for(const model of sdModels) {
   if(sd.discount.includes(model)){
     const images=model.endsWith('i2v')?['a']:[];
     for (const resolution of sd.discountResolutions) {
       const {payload}=buildVideo({model,...fixture,images,resolution,generate_audio:true,seed:1});
       a.deepEqual(payload.metadata,{resolution,ratio:images.length?'adaptive':'16:9'});
     }
     continue;
   }
   const global=model.includes('-global-'), mode=model.split('-').at(-1), flash=model.includes('-flash-');
   const r=buildVideo({model,...fixture,generate_audio:false,seed:0,return_last_frame:true,
     resolution:flash&&global?'native1080p':flash?'1080p':global?'native4k':'native1080p',
     images:mode==='i2v'?['a','b']:mode==='multi'?['a','b','a']:[],videos:mode==='multi'?['v']:[]});
   a.equal(r.payload.seconds,'4');a.equal(r.payload.model,model);a.equal(r.payload.metadata.generate_audio,false);
   a.equal(r.payload.metadata.resolution,global?(flash?'native1080p':'native4k'):'1080p');
   a.equal('seed' in r.payload.metadata,global);a.equal('return_last_frame' in r.payload.metadata,global);
   if(mode==='i2v')a.equal(r.payload.metadata.ratio,'adaptive');
   if(mode==='multi')a.deepEqual(r.references.image,['a','b','a']);
 }
});
test('variant-only controls are not leaked across models',()=>{
 const glob='seedance-2.6-global-standard-multi', std='seedance-2.6-standard-multi', flash='seedance-2.6-flash-multi';
 a.throws(()=>buildVideo({model:std,...fixture,referenceTask:'edit',videos:['v']}),/reference task/);
 a.throws(()=>buildVideo({model:glob,...fixture,referenceTask:'extend',images:['img']}),/source video/);
 const edit=buildVideo({model:glob,...fixture,referenceTask:'edit',videos:['v'],ratio:'4:3',seed:0,return_last_frame:true}).payload;
 a.deepEqual(edit.metadata,{resolution:'720p',ratio:'adaptive',omni_reference_task_type:'edit',duration:-1,generate_audio:true,seed:0,return_last_frame:true});
 a.equal(edit.seconds,undefined);
 a.equal(buildVideo({model:std,...fixture,seconds:-1,images:['a']}).payload.seconds,'5');
 a.throws(()=>buildVideo({model:flash,...fixture,resolution:'4k',images:['a']}),/resolution/);
 a.throws(()=>buildVideo({model:flash,...fixture,images:Array(11).fill('x')}),/count/);
 a.throws(()=>buildVideo({model:std,...fixture,images:Array(31).fill('x')}),/count/);
 a.throws(()=>buildVideo({model:'seedance-2.6-standard-i2v',...fixture}),/first frame/);
 const m=buildVideo({model:magi,...fixture,ratio:'16:9',prompt:'@image 1 moves',images:['a'],seed:0,generate_audio:false});
 a.deepEqual(m.payload,{model:magi,prompt:'@Image1 moves',seconds:'4',metadata:{ratio:'16:9',resolution:'1080p'}});
 a.throws(()=>buildVideo({model:magi,...fixture,audios:['a','a','a','a']}),/count/);
});
test('local SD2.6 transport sends an ordered content array and preserves tail-frame query',async()=>{
 const sharp=require('sharp'),image=await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).png().toBuffer();
 const src='data:image/png;base64,'+image.toString('base64');
 const model='seedance-2.6-global-standard-multi',calls=[];
 const fetchImpl=async(url,init)=>{
  a.equal(new URL(url).hostname,'api.seedance.nz');
  calls.push({url,method:init.method,body:typeof init.body==='string'?JSON.parse(init.body):null});
  if(url.endsWith('/files/upload'))return Response.json({url:'https://example.test/fixture.png'});
  return init.method==='POST'?Response.json({task_id:'task_dec19_local_1'}):Response.json({model,status:'SUCCESS',data:{content:{video_url:'https://example.test/v.mp4',last_frame_url:'https://example.test/last.png'}}});
 };
 const x=await provider.submitDec06VideoTask({model,...fixture,images:[src,src],return_last_frame:true},'fixture',{fetchImpl,uploadIntervalMs:0});
 a.equal(x.taskId,'task_dec19_local_1');
 const submit=calls.find(x=>x.url.endsWith('/video/generations'));
 a.deepEqual(submit.body.metadata.content,Array(2).fill({type:'image_url',image_url:{url:'https://example.test/fixture.png'}}));
 a.equal(submit.body.images,undefined);
 a.equal((await provider.queryDec06VideoTask('task_dec19_local_1','fixture',{model,fetchImpl})).lastFrameUrl,'https://example.test/last.png');
 a.equal(calls.filter(x=>x.url.endsWith('/video/generations')).length,1);
});
test('Step Audio voice/rate and ASR multipart differ from Whisper',async()=>{
 a.deepEqual(buildTts({model:tts.model,prompt:'Hello'}).metadata,{voice:'lively-girl',speed:1});
 a.throws(()=>buildTts({model:tts.model,prompt:'x',speed:2.01}),/speed/);
 a.throws(()=>buildTts({model:tts.model,prompt:'x',audioUrls:['x']}),/reference/);
 const audio='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAAAA';
 const fetchImpl=async(url,init)=>{a.match(url,/audio\/transcriptions$/);a.equal(init.body.get('model'),asr);
   a.equal(init.body.get('response_format'),'json');a.ok(init.body.get('file').size);return Response.json({text:'Hello.'});};
 await a.rejects(provider.transcribeAudio({model:asr,responseFormat:'srt',audioUrl:audio},'fixture',{fetchImpl}),/only supports JSON/);
 a.equal((await provider.transcribeAudio({model:asr,audioUrl:audio},'fixture',{fetchImpl})).text,'Hello.');
});
test('Decision sends only state/questions to the sync route; invalid response fails closed',async()=>{
 const req={state:'Request a refund',questions:decision.questions};
 const body=buildDecision(req);a.equal(body.model,decision.model);
 a.throws(()=>decisionResult({answers:{team:{choice:'wrong'}}},body),/invalid choice/);
 const fetchImpl=async(url,init)=>{a.match(url,/\/v1\/decisions$/);a.deepEqual(JSON.parse(init.body),body);
   return Response.json({answers:{team:{choice:'billing',probabilities:{billing:.9,support:.1}}}});};
 const out=await provider.decideStructured(req,'fixture',{fetchImpl});
 a.equal(out.firstChoice,'billing');a.deepEqual(out.answers.team.probabilities,{billing:.9,support:.1});
});
