import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { apps, appModels, appDefaults, appInputKinds, recoveryKinds, appOutput } from '../src/utils/nzComfyApps.ts';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery.ts';
import { getNodePortKinds, isConnectionValid } from '../src/config/portTypes.ts';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { buildDec06VideoRequest } from '../src/utils/dec06Media.ts';
import { sd26Profile } from '../src/utils/dec19Media.ts';
const require=createRequire(import.meta.url);
const {workflows}=require('../scripts/generate-nz-comfy-app-workflows.cjs');
const authority=require('../backend/src/collaboration/runIntentAuthority');
const {prepare}=require('../backend/src/providers/nzComfyApps');
const {buildVideo,current:{kling}}=require('../backend/src/providers/dec06Media');

test('28 workflows: provider identity, input order, connections and persisted data',()=>{
  assert.equal(workflows.length,28);
  assert.equal(new Set(workflows.map((flow:any)=>flow.title)).size,28);
  assert.equal(appModels.length,19);
  for(const flow of workflows){
    const raw=readFileSync(new URL('../docs/workflows/'+flow.title+'.json',import.meta.url),'utf8');
    assert.doesNotMatch(raw,/https?:\/\/|sk-[a-zA-Z0-9]{8}|task_[a-zA-Z0-9]/);
    assert.deepEqual(JSON.parse(raw),flow);
    const graph=workflowManifestToFragment(flow)!;
    const node=graph.nodes.find(n=>n.id==='generation')!, model=String(node.data.model);
    assert.deepEqual(authority.providerDeclarationForNode(node,graph),{provider:'seedance-nz',model},flow.title);
    const prior:typeof graph.edges=[];
    for(const edge of graph.edges){
      assert.ok(isConnectionValid(graph.nodes.find(n=>n.id===edge.source) as never,graph.nodes.find(n=>n.id===edge.target) as never,edge,prior),flow.title+' '+edge.id);
      prior.push(edge);
    }
    if(node.type!=='nzComfyApp')continue;
    const spec=apps[model];
    assert.deepEqual(getNodePortKinds(node as never,'input'),appInputKinds(spec));
    assert.deepEqual(getNodePortKinds(node as never,'output'),[spec.kind]);
    assert.deepEqual(node.data.appParams,appDefaults(spec));
    const media=Object.fromEntries(Object.entries(spec.inputs).map(([k,[min]])=>[k,Array(min).fill('x')]));
    const req={model,params:node.data.appParams,prompt:node.data.prompt,...media};
    prepare(req);
    assert.throws(()=>prepare({...req,params:{bogus:true}}));
    for(const k of ['images','audios','videos'] as const)
      assert.throws(()=>prepare({...req,[k]:Array((spec.inputs[k]?.[1]||0)+1).fill('x')}));
    const result=Array.from({length:spec.outputs},(_,i)=>String(i));
    assert.deepEqual((appOutput(spec.kind,result) as any)[spec.kind+'Urls'],result);
    assert.equal(inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'task_example'})?.kind,recoveryKinds[spec.kind],model);
  }
});

test('Kling preserves two-frame default, explicit reference supports 1–9 and draft inherits only',()=>{
  const build=(n:number,mode?:string,prompt='Image 1')=>buildVideo(buildDec06VideoRequest(kling.image,prompt,4,'3:4','480p',{kling45Mode:mode},
    {images:Array.from({length:n},(_,i)=>String(i)),videos:[],audios:[]}));
  assert.equal(build(2).payload.metadata.generation_type,'frame');
  assert.throws(()=>build(3));
  for (const n of [1,2,9]) {
    const r=build(n,'reference','图'+n);
    assert.equal(r.images.length,n);
    assert.deepEqual(r.payload.metadata,{resolution:'480p',generation_type:'reference',ratio:'3:4'});
  }
  for(const n of [0,10]) assert.throws(()=>build(n,'reference'));
  assert.throws(()=>build(2,'reference','Image 3'));
  assert.throws(()=>buildVideo({model:kling.draft,draft_task_id:'task_sample',images:['x']}));
});
test('Global Flash caps and resolution modes are distinct from Global Standard',()=>{
  for(const mode of ['t2v','i2v','multi']){
    const model='seedance-2.6-global-flash-'+mode,p=sd26Profile(model)!;
    assert.equal(p.global&&p.flash,true);
    assert.deepEqual(p.resolutions,['720p','480p','native1080p']);
    if(mode==='multi') assert.deepEqual([p.images,p.videos,p.audios],[10,5,5]);
    const {buildVideo:buildSD}=require('../backend/src/providers/dec19Media');
    const req={model,prompt:'rain',seconds:4,images:mode==='t2v'?[]:['s']};
    assert.equal(buildSD({...req,resolution:'480p'}).payload.metadata.resolution,'480p');
    assert.throws(()=>buildSD({...req,resolution:'native4k'}));
  }
});
test('Context ordering, duration ranges, enhancement opt-in, non-prompt and frame limits',()=>{
  const req={model:'comfyui-h3-continue',prompt:'walk',images:['s']};
  assert.equal(prepare(req).meta.context_enabled,false);
  assert.ok(!('enhance_prompt' in prepare(req).payload));
  assert.throws(()=>prepare({...req,params:{context_enabled:true}}));
  assert.throws(()=>prepare({...req,images:['a','b'],params:{duration_seconds:10}}));
  assert.throws(()=>prepare({...req,model:'comfyui-h3-person-swap',videos:['s','c']}));
  assert.throws(()=>prepare({...req,model:'comfyui-h3-selflift-scene',audios:['a'],params:{resolution:'1024p',end_time:6}}));
  assert.throws(()=>prepare({...req,model:'comfyui-wan-animate-motion',prompt:'',videos:['v'],params:{frame_load_cap:721}}));
  assert.throws(()=>prepare({...req,model:'comfyui-character-card'}));
});
