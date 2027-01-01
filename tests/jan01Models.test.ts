import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { getNodePortKinds, isConnectionValid } from '../src/config/portTypes.ts';
import { buildDec06VideoRequest } from '../src/utils/dec06Media.ts';
import { buildRunPreflightDiagnostics } from '../src/utils/runPreflightContext.ts';
import { sd26Profile } from '../src/utils/dec19Media.ts';
import { buildMidjourneyNzRequest } from '../src/utils/midjourneyNz.ts';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery.ts';
import { buildWhisperTranscribeRequestBody } from '../src/services/generation.ts';
const require=createRequire(import.meta.url);
const { workflows }=require('../scripts/generate-jan01-workflows.cjs');
const { providerDeclarationForNode }=require('../backend/src/collaboration/runIntentAuthority');
const nz=require('../backend/src/providers/seedanceNz');
const dec=require('../backend/src/providers/dec19Media');
const {prepare}=require('../backend/src/providers/nzComfyApps');
const media={images:[],videos:['v'],audios:[]};

test('19 saved fragments import, use the expected budget provider, retain order and connect',()=>{
  assert.equal(new Set(workflows.map((w:any)=>w.title)).size,19);
  for(const flow of workflows){
    const raw=readFileSync(new URL('../docs/workflows/'+flow.title+'.json',import.meta.url),'utf8');
    assert.doesNotMatch(raw,/https?:\/\/|sk-[a-zA-Z0-9]{8}|task_[a-zA-Z0-9]|api_key/i);
    assert.deepEqual(JSON.parse(raw),flow);
    const graph=workflowManifestToFragment(flow)!;
    const gen=graph.nodes.find(n=>n.id==='generation')!;
    const model=flow.title.replace(/-video-node$/,'');
    const actual=providerDeclarationForNode(gen,graph);
    assert.equal(actual.provider,'seedance-nz',flow.title);
    assert.equal(actual.model,model==='midjourney-v9'?'midjourney-imagine':model,flow.title);
    const check=(houseKey:string)=>buildRunPreflightDiagnostics({nodes:[gen],edges:[],executionNodeIds:[gen.id],projectId:'fixture',
      settings:{zhenzhenApiKey:'',zhenzhenSd2ApiKey:houseKey,advancedProviders:[]} as any,assets:[],providersComplete:true,policy:null});
    assert.ok(check('').capability.some(x=>x.ruleId==='provider.seedance-nz-credential-missing'),flow.title);
    assert.ok(!check('house').capability.some(x=>x.ruleId.includes('credential-missing')),flow.title);
    if(gen.type==='audio')assert.deepEqual(getNodePortKinds(gen as never,'output',model.endsWith('asr')?'text':'audio-0'),[model.endsWith('asr')?'text':'audio']);
    const prior:typeof graph.edges=[];
    for(const edge of graph.edges){
      assert.ok(isConnectionValid(graph.nodes.find(n=>n.id===edge.source) as never,graph.nodes.find(n=>n.id===edge.target) as never,edge,prior),flow.title+' '+edge.id);
      prior.push(edge);
    }
    if(gen.type==='video'||gen.type==='seedance26'||model.startsWith('qwen-image-')) {
      const desc=inferRunRecoveryDescriptor({provider:'seedance-nz',taskId:'task_example',model});
      assert.equal(desc?.kind,gen.type==='image'?'seedream-nz':'media-dec06',model);
    }
  }
});
test('MJ9 Imagine only: fast, optional HD and thinking, no incompatible controls',async()=>{
  const req=buildMidjourneyNzRequest({mjNzVersion:'9',mjNzThinking:true,mjNzHd:true},'small boat',[]);
  const build=async(overrides={})=>(await nz.buildMidjourneyPayload({...req,...overrides},'fixture')).payload;
  assert.deepEqual(await build(),{prompt:'small boat',version:'9',speed:'fast',thinking:true,hd:true});
  for(const extra of [{quality:'1'},{niji:true},{draft:true},{speed:'relax'},{prompt:'boat --ar 5:1'},{version:'8.2'}])
    await assert.rejects(build(extra));
});
test('Magi 2.5 accepts text and 50/10/10 reference slots without legacy options',()=>{
  const model='magi-2-5';
  const refs={images:Array(50).fill('i'),videos:Array(10).fill('v'),audios:Array(10).fill('a')};
  const profile=sd26Profile(model)!;
  assert.deepEqual([profile.images,profile.videos,profile.audios],[50,10,10]);
  const req=buildDec06VideoRequest(model,'@image1 moves',30,'16:9','1080p',{seed:3,generateAudio:false},refs);
  assert.deepEqual(dec.buildVideo(req).payload,{model,prompt:'@Image1 moves',seconds:'30',metadata:{resolution:'1080p',ratio:'16:9'}});
  for(const [k,v] of Object.entries(refs))assert.throws(()=>dec.buildVideo({...req,[k]:[...v,'extra']}),/count/);
  assert.throws(()=>dec.buildVideo({...req,seconds:31}));
});
test('Qwen 3.5 uses metadata, custom dimensions and hard limits; ASR selects JSON',async()=>{
  const req={model:'qwen-image-3.5-t2i',prompt:'船',force_rgba:true,enable_thinking:false,prompt_extend_mode:'direct'};
  const build=async(fields={})=>(await nz.buildImagePayload({...req,...fields},'fixture')).payload;
  assert.deepEqual((await build()).metadata,{force_rgba:true,enable_thinking:false,prompt_extend:true,prompt_extend_mode:'direct'});
  for(const fields of [{prompt:'a'.repeat(3001)},{sizing_mode:'custom_size',size:'256*512'},
    {model:'qwen-image-3.5-i2i',images:Array(11).fill('i')},{model:'qwen-image-3.5-i2i',images:['i'],consistent_edit:true}])
    await assert.rejects(build(fields),{status:400});
  assert.deepEqual(buildWhisperTranscribeRequestBody({audioUrl:'a',model:'qwen-audio-4-asr'}),{model:'qwen-audio-4-asr',audioUrl:'a',response_format:'json'});
});
test('video tools preserve parameters; app-specific limits are enforced',()=>{
  const make=(id:string,data={})=>buildDec06VideoRequest(id,'ignore',5,'16:9','720p',data,media);
  assert.deepEqual(make('comfyui-astra-fi',{astraFps:48}),{model:'comfyui-astra-fi',...media,frame_rate:48});
  assert.deepEqual(prepare(make('comfyui-astra-fi')).meta,{frame_rate:60});
  assert.throws(()=>prepare(make('comfyui-astra-fi',{astraFps:121})),{status:400});
  const rules=[{startTime:0,endTime:3}];
  const req=make('smart-erase',{smartMode:'manual',smartPresets:'subtitle+watermark',smartRules:JSON.stringify(rules)});
  assert.deepEqual(req.presets,['subtitle','watermark']);
  assert.deepEqual(prepare(req).meta,{mode:'manual',presets:['subtitle','watermark'],output_format:'mp4',output_encode_mode:'Quality',erase_hint_rules:rules});
  assert.throws(()=>prepare({...req,erase_hint_rules:[{startTime:1,endTime:0}]}),{status:400});
  assert.deepEqual(req.erase_hint_rules,rules);
  assert.throws(()=>prepare({model:'comfyui-h3-singularity-v3',images:['i'],audios:['a'],prompt:'ok',params:{duration_seconds:16,resolution:'0.7MP'}}));
});

test('drama recovery keeps script text and files; video edit preserves the two ordered clips',async()=>{
  const {normalizeRecoveryPayload}=require('../backend/src/services/runRecovery');
  const descriptor={kind:'media-dec06',model:'drama-script',taskId:'fixture'};
  const file='/files/output/script.md';
  const data={status:'succeeded',resultText:'Scene A',fileUrls:[file]};
  const result=normalizeRecoveryPayload({data},descriptor);
  assert.deepEqual(result.outputs.map((o:any)=>o.kind),['text','file']);
  assert.equal(result.outputs[0].text,'Scene A');
  assert.equal(normalizeRecoveryPayload({status:'succeeded'},descriptor).state,'pending');
  const model='comfyui-h3-video-edit', primary='https://example.test/main.mp4',second='https://example.test/compare.mp4';
  const r=await nz.queryDec06VideoTask('fixture','fixture',{model,fetchImpl:async()=>Response.json({data:{
    model,status:'SUCCESS',result_url:primary+'?a',data:{content:{video_urls:[primary+'?b',second]}}}})});
  assert.deepEqual(r.videoUrls,[primary+'?b',second]);
});
