import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isConnectionValid, getNodePortKinds } from '../src/config/portTypes.ts';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery.ts';
import { DEC24, speechSelection, embeddingInput, similarityToFirst } from '../src/utils/dec24Media.ts';
import { buildWhisperTranscribeRequestBody } from '../src/services/generation.ts';
import { buildMossJcRequest } from '../src/utils/mossImage.ts';
import { buildH3VideoRequest } from '../src/utils/h3Turbo.ts';

const require = createRequire(import.meta.url);
const {cases,fragment} = require('../scripts/generate-dec24-media-workflows.cjs');
const authority = require('../backend/src/collaboration/runIntentAuthority');
const catalog = require('../backend/src/shared/creativeModelCatalog.json');
const recovery = require('../backend/src/services/runRecovery');

for (const row of cases) test('import, identity, edges, catalog and recovery: '+row[0],()=>{
  const raw=readFileSync(new URL('../docs/workflows/'+row[0]+'.json',import.meta.url),'utf8');
  assert.doesNotMatch(raw,/api.?key|bindingToken|requestId|taskId|https?:\/\//i);
  assert.deepEqual(JSON.parse(raw),fragment(row));
  const parsed=workflowManifestToFragment(JSON.parse(raw))!;
  const nodes=new Map(parsed.nodes.map(n=>[n.id,n]));
  const generation=nodes.get('generation')!;
  const [,type,fields]=row;
  const model=fields.decisionModel || fields.apiModel || fields.model;
  assert.deepEqual(authority.providerDeclarationForNode(generation,parsed),{provider:'seedance-nz',model});
  assert.ok(JSON.stringify(catalog).includes(JSON.stringify(model)));
  if(model===DEC24.upscale) assert.deepEqual(getNodePortKinds(generation as never,'input'),['video']);
  if(model.includes('tudou')) assert.deepEqual(getNodePortKinds(generation as never,'input'),['text','image','audio']);
  if(type==='audio'){
    const s=speechSelection(fields.audioProviderMode,fields);
    assert.equal(s.model,model);
    assert.deepEqual(getNodePortKinds(generation as never,'input'),s.asr?['audio']:['text']);
    assert.deepEqual(getNodePortKinds(generation as never,'output','audio-1'),[]);
    if (s.asr) assert.deepEqual(buildWhisperTranscribeRequestBody({model,audioUrl:'local',language:'zh',responseFormat:'verbose_json'}),
      {model,audioUrl:'local',language:'zh',response_format:'verbose_json'});
  }
  if(type!=='llm' && !DEC24.asr.includes(model)){
    const desc=inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'fixture'});
    assert.equal(desc?.model,model);
    const req=recovery.recoveryRequest('http://localhost',desc);
    assert.match(req.url,/fixture/);
    assert.ok(decodeURIComponent(req.url).includes(model),req.url);
  }
  const prior:typeof parsed.edges=[];
  for (const edge of parsed.edges) {
    assert.ok(isConnectionValid(nodes.get(edge.source) as never,nodes.get(edge.target) as never,edge,prior),row[0]);
    prior.push(edge);
  }
});
test('batch text retains duplicates and order; similarity handles zero vectors',()=>{
  assert.equal(embeddingInput('a\nb','text'),'a\nb');
  assert.deepEqual(embeddingInput('a\n  \na','lines'),['a','a']);
  assert.deepEqual(embeddingInput('["b","a"]','json'),['b','a']);
  assert.throws(()=>embeddingInput('[null]','json'));
  assert.deepEqual(similarityToFirst([[1,0],[2,0],[0,1],[0,0]]).map(r=>r.cosine),[1,0,null]);
});
test('video and image settings use per-model constraints',()=>{
  const m='minimax-h3-turbo/se-tudou-drama';
  assert.equal(buildH3VideoRequest(m,'test',[],[],[],{},3,'608p','21:9').model,m);
  assert.throws(()=>buildH3VideoRequest(m,'<Picture 1>',[],[],[],{},3,'608p','21:9'));
  assert.equal(buildMossJcRequest('test',[],'3:4','4k','comfyui-moss-krea2').model,'comfyui-moss-krea2');
  assert.throws(()=>buildMossJcRequest('test',[],'21:9','1k','comfyui-moss-krea2'));
});
