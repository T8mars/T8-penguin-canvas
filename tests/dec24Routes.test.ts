import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import {createRequire} from 'node:module';
import {DEC24 as c, speechSelection} from '../src/utils/dec24Media.ts';
import * as client from '../src/services/generation.ts';

const require = createRequire(import.meta.url);

test('real client and Express proxy preserve provider identity, payloads and polling for all 20 models',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'t8-media-contract-'));
  const cfg=require('../backend/src/config.js');
  const files={SETTINGS_FILE:cfg.SETTINGS_FILE,OUTPUT_DIR:cfg.OUTPUT_DIR};
  cfg.SETTINGS_FILE=path.join(dir,'settings.json');cfg.OUTPUT_DIR=dir;
  fs.writeFileSync(cfg.SETTINGS_FILE,JSON.stringify({zhenzhenSd2ApiKey:'fixture-budget',zhenzhenApiKey:'fixture-workshop'}));
  const provider=require('../backend/src/providers/seedanceNz.js');
  const originals:Record<string,any>={};
  const sent:string[]=[], polls:string[]=[];
  const transport=async(url:string,init:any)=>{
    assert.equal(init.headers.Authorization,'Bearer fixture-budget');
    const u=new URL(url);assert.equal(u.origin,'https://api.seedance.nz');
    if(!init.method || init.method==='GET'){
      const model=sent[Number(u.pathname.split('/').pop()!.split('_')[1])];
      polls.push(model);
      assert.equal(u.pathname.split('/')[2],model===c.upscale || model.includes('tudou')?'video':c.tts.includes(model)?'audio':'image');
      return Response.json({model,status:'RUNNING',progress:20});
    }
    if(u.pathname==='/v1/files/upload')return Response.json({url:'https://example.test/input.mp4'});
    if(u.pathname==='/v1/audio/transcriptions'){
      const form=init.body;
      sent.push(form.get('model'));assert.equal(form.get('language'),'zh');assert.equal(form.get('response_format'),'verbose_json');
      return Response.json({text:'test',segments:[{start:0,end:1,text:'test'}],words:[{word:'test',start:0,end:1}]});
    }
    const body=JSON.parse(init.body);sent.push(body.model);
    if(u.pathname==='/v1/embeddings')return Response.json({data:[{index:0,embedding:[1,2]}]});
    if(u.pathname==='/v1/decisions')return Response.json({answers:{refund:{type:'noul',noul:false}}});
    if(body.model===c.upscale){
      assert.equal(u.pathname,'/v1/video/generations');
      assert.deepEqual(body.metadata,{video_url:['https://example.test/input.mp4'],bitrate:15});
      assert.ok(!body.prompt);
    }
    return Response.json({task_id:'fixture_'+(sent.length-1)});
  };
  for(const name of ['submitImageTask','queryImageTask','submitH3TurboVideoTask','queryH3TurboVideoTask','submitUpscalerTask','queryUpscalerTask','submitAudioTask','queryAudioTask','transcribeAudio','decideStructured']){
    originals[name]=provider[name];provider[name]=(input:any,key:string,opts:any)=>originals[name](input,key,{...opts,fetchImpl:transport,seedance25DurationProbe:()=>2});
  }
  const app=express();app.use(express.json());app.use('/api/proxy',require('../backend/src/routes/proxy.js'));
  const server=await new Promise<any>(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const http=globalThis.fetch;
  globalThis.fetch=(input,init)=>{
    assert.ok(String(input).startsWith('/api/proxy/'));
    return http('http://127.0.0.1:'+server.address().port+input,init);
  };
  t.after(()=>{globalThis.fetch=http;server.close();Object.assign(cfg,files);Object.assign(provider,originals);fs.rmSync(dir,{recursive:true,force:true});});
  for(const model of c.embeddings){
    const r=await client.requestStructuredDecision({model,input:'hello'});assert.deepEqual(r.vectors,[[1,2]]);
  }
  const decision=await client.requestStructuredDecision({model:c.snap,state:'read',questions:{refund:{type:'noul',instructions:'Refund?'}}});
  assert.ok(decision.answers.refund);
  for(const model of c.asr){
    const s=speechSelection(model.startsWith('inworld')?'inworld':'voxtral',{inworldModel:model,voxtralModel:model});
    const r=await client.transcribeWhisper({audioUrl:'data:audio/wav;base64,UklGRg==',model:s.asrModel,language:'zh',responseFormat:'verbose_json'});
    assert.equal(r.model,model);assert.equal(r.words?.length,1);assert.equal(r.segments?.length,1);
  }
  for(const model of c.tts){
    const s=speechSelection(model.startsWith('inworld')?'inworld':'voxtral',{inworldModel:model,voxtralModel:model});
    const r=await client.submitSeedanceNzAudio({model:s.ttsModel,prompt:'hello',...s.speechFields});
    await client.querySeedanceNzAudio(r.taskId,{},{model});
  }
  const image=await client.submitSeedreamNz({model:'comfyui-moss-krea2',prompt:'sky',resolution:'4k',ratio:'3:4'});
  await client.querySeedreamNz(image.taskId,{},'comfyui-moss-krea2');
  const h3=await client.submitH3TurboVideo({model:'minimax-h3-turbo/se-tudou-drama',prompt:'sky',images:[],audios:[],seconds:'3',ratio:'16:9',resolution:'480p'});
  await client.queryH3TurboVideo(h3.taskId,{model:h3.model});
  const ali=await client.submitUpscaler({model:'aliyun-video-superres',bitrate:15,videos:['data:video/mp4;base64,AAAAAGZ0eXBpc29t']});
  await client.queryUpscaler(ali.taskId,c.upscale);
  assert.equal(sent.length,20);assert.equal(new Set(sent).size,20);
  assert.deepEqual(polls,sent.slice(-6));
});
