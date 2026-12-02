import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { workflowManifestToFragment } from '../src/utils/workflowResource';
import { buildNewImageRequest } from '../src/utils/g26Krea';
import { IMAGE_MODELS, SEED_AUDIO_MODELS } from '../src/providers/models';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { isConnectionValid } from '../src/config/portTypes';
import { selectSourceHandleData } from '../src/utils/sourceHandleData';
import shared from '../backend/src/shared/dec02MediaContract.json';

const require = createRequire(import.meta.url);
const provider = require('../backend/src/providers/seedanceNz');
const { build3d, buildAudio } = require('../backend/src/providers/dec02Media');
const authority = require('../backend/src/collaboration/runIntentAuthority');
const recovery = require('../backend/src/services/runRecovery');
const { hunyuan: h, audio: a } = shared;

test('Anima Base appends to the existing family without changing the default or old API shape', async () => {
  const family = IMAGE_MODELS.find(row => row.id === 'anima')!;
  assert.equal(family.apiModel, 'Anima-v1-t2i');
  assert.deepEqual(family.apiModelOptions.map(row => row.value), ['Anima-v1-t2i','Anima-base-t2i']);
  for (const ratio of family.aspectRatios) {
    const request = buildNewImageRequest('Anima-base-t2i',' A blue cup ',[],{animaRatio:ratio});
    const {payload} = await provider.buildImagePayload({...request, size: '4k', n: 4, seed: 5}, 'fixture');
    assert.deepEqual(payload,{ model:'Anima-base-t2i',prompt:'A blue cup',metadata:{ratio} });
  }
  await assert.rejects(provider.buildImagePayload({model:'Anima-base-t2i',prompt:'x',images:[],refImages:['x']},'fixture'),/reference/);
  assert.equal(inferRunRecoveryDescriptor({provider:'seedance-nz',model:'Anima-base-t2i',taskId:'fixture'})?.kind,'seedream-nz');
});

test('Hunyuan 3.6 separates text, ordered views and Geometry from legacy 3.1 fields', async () => {
  const text = await provider.buildHunyuan3dPayload({model:h.text,prompt:' A blue cup ',generate_type:'Geometry',
    face_count:1000,face_strict_mode:false,style:'qinghuaci',texture_resolution:'8k',enable_pbr:true},'fixture');
  assert.deepEqual(text.payload,{model:h.text,prompt:'A blue cup',generate_type:'Geometry',face_count:1000,face_strict_mode:false,style:'qinghuaci'});
  const image = build3d({model:h.image,images:['front','back'],views:'back',prompt:'not sent',style:'not sent',
    face_count:2000000,enable_pbr:true,texture_resolution:'8k',texture_format:'png',seamless_texture:true,bake_lighting:true,ao_strength:0.4});
  assert.deepEqual(image.payload,{model:h.image,generate_type:'Normal',face_count:2000000,enable_pbr:true,
    texture_resolution:'8k',texture_format:'png',seamless_texture:true,views:'back',bake_lighting:true,ao_strength:0.4});
  assert.deepEqual(image.images,['front','back']);
  assert.throws(()=>build3d({model:h.image,images:['front','back','left'],views:'back,back'}),/unique/);
  assert.throws(()=>build3d({model:h.image,images:[]}),/images/);
  assert.throws(()=>build3d({model:h.text,prompt:'x',generate_type:'Sketch'}),/generate_type/);
  assert.throws(()=>build3d({model:h.text,prompt:'x'.repeat(1025)}),/1024/);
  assert.equal((await provider.buildHunyuan3dPayload({model:'hunyuan3d-v3.1-text-to-3d',prompt:'old'},'fixture')).payload.face_count,500000);
});

test('Hunyuan 3.6 validates all inputs before upload and keeps original-task attachments', async () => {
  const sharp = require('sharp');
  const front='data:image/webp;base64,'+(await sharp({create:{width:256,height:256,channels:3,background:'red'}}).webp().toBuffer()).toString('base64');
  let writes = 0;
  await assert.rejects(provider.buildHunyuan3dPayload({model:h.image,images:[front,front]},'fixture',{
    fetchImpl:async()=>{writes++;throw Error('unexpected upload');},
  }),/front view only/);
  assert.equal(writes,0);
  const result=await provider.queryHunyuan3dTask('original','fixture',{model:h.image,fetchImpl:async (url:string, init:any)=>{
    assert.match(url,/\/v1\/3d\/generations\/original$/);assert.notEqual(init.method,'POST');
    return Response.json({data:{model:h.image,status:'SUCCESS',result_url:'https://example.test/mesh.glb',
      data:{content:{file_urls:['https://example.test/textures.zip','https://example.test/mesh.glb']}}}});
  }});
  assert.deepEqual(result.modelUrls,['https://example.test/mesh.glb','https://example.test/textures.zip']);
});

test('Seed Audio 1.5 model profiles prevent mixed or excessive input and keep exact fields', () => {
  const dub=buildAudio({model:a.dub,prompt:'ignored',videoUrls:['v'],seedAudio15:{target_language:'pt-BR',format:'pcm'}});
  assert.equal(dub.endpoint,'video');
  assert.deepEqual(dub.payload,{model:a.dub,metadata:{target_language:'pt-BR'}});
  assert.throws(()=>buildAudio({model:a.dub,videoUrls:['v'],seedAudio15:{target_language:'zh',custom_subtitle_url:'http://127.0.0.1/local.srt'}}),/public/);
  const split=buildAudio({model:a.split,prompt:'separate',audioUrls:['fixture'],seedAudio15:{format:'mp3',sample_rate:48000}});
  assert.deepEqual(split.payload,{model:a.split,prompt:'separate',metadata:{format:'mp3'}});
  assert.throws(()=>buildAudio({model:a.split,prompt:'separate',audioUrls:['a','b']}),/count/);
  assert.throws(()=>buildAudio({model:a.generate,prompt:'speak',images:['image'],audioUrls:['audio']}),/count/);
  for (const model of a.voiceOver) {
    const vo=buildAudio({model,prompt:'Complete script.',videoUrls:['source'],audioUrls:Array(6).fill('voice'),seedAudio15:{sample_rate:48000}});
    assert.equal(vo.endpoint,'audio');assert.equal(vo.audios.length,6);
    assert.throws(()=>buildAudio({model,prompt:' ',videoUrls:['only']}),/prompt/);
    assert.throws(()=>buildAudio({model,prompt:'line',videoUrls:['v1','v2']}),/count/);
  }
});

test('dubbing video/audio connections remain separate, and all separation tracks use the primary audio port', () => {
  const raw={apiModel:a.dub,videoUrl:'video',audioUrls:['track-1','track-2','track-3'],tracks:[{title:'Dialogue'},{title:'Effects'},{title:'Music'}]};
  assert.deepEqual(selectSourceHandleData(raw,new Set(['video']))[0],{seedAudio15Output:true,audioUrl:undefined,audioUrls:[],tracks:[],videoUrl:'video'});
  const audio=selectSourceHandleData(raw,new Set(['audio-0']))[0];
  assert.deepEqual(audio.audioUrls,raw.audioUrls);assert.equal(audio.videoUrl,undefined);
  assert.deepEqual(selectSourceHandleData({...raw,apiModel:a.split},new Set(['audio-0']))[0].audioUrls,raw.audioUrls);
});

test('real query routes distinguish video dubbing and audio-only stems with metadata', async () => {
  const videoUrl='https://example.test/dub.mp4', audioUrl='https://example.test/voices.wav', second='https://example.test/music.wav';
  const dubbed=await provider.queryAudioTask('same-id','fixture',{model:a.dub,fetchImpl:async(url:string,init:any)=>{
    assert.match(url,/\/v1\/video\/generations\/same-id$/);assert.notEqual(init.method,'POST');
    return Response.json({data:{model:a.dub,status:'SUCCESS',result_url:videoUrl,data:{content:{audio_urls:[audioUrl]}}}});
  }});
  assert.equal(dubbed.videoUrl,videoUrl); assert.deepEqual(dubbed.audioUrls,[audioUrl]);
  const split=await provider.queryAudioTask('same-id','fixture',{model:a.split,fetchImpl:async(url:string)=>{
    assert.match(url,/\/v1\/audio\/generations\/same-id$/);
    return Response.json({data:{model:a.split,status:'SUCCESS',data:{content:{stems:[{audio_url:audioUrl,label:'Voice'},{audio_url:second,role:'Music'}]}}}});
  }});
  assert.deepEqual(split.audioUrls,[audioUrl,second]);assert.deepEqual(split.audioTitles,['Voice','Music']);
  const descriptor=inferRunRecoveryDescriptor({provider:'seedance-nz',model:a.dub,taskId:'same-id'})!;
  const query=recovery.recoveryRequest('http://127.0.0.1',descriptor);
  assert.equal(query.options.method,'GET');
  assert.equal(new URL(query.url).searchParams.get('model'),a.dub);
  const normalized=recovery.normalizeRecoveryPayload({data:{status:'succeeded',videoUrl,audioUrls:[audioUrl]}},descriptor);
  assert.deepEqual(normalized.outputs.map((output:any)=>output.kind),['video','audio']);
});

test('eight saved JSON workflows import with exact authority and compatible ports', () => {
  const {cases,workflow}=require('../scripts/generate-dec02-media-workflows.cjs');
  assert.equal(cases.length,8);
  assert.equal(SEED_AUDIO_MODELS[0],'doubao-seed-audio-1.0');
  for(const item of cases) {
    const source=readFileSync(new URL(`../docs/workflows/${item.model.toLowerCase()}.json`,import.meta.url),'utf8');
    assert.doesNotMatch(source,/sk-|api.?key|taskId|https?:|resultUrl/i);
    const manifest=JSON.parse(source);
    assert.deepEqual(manifest,workflow(item));
    const graph=workflowManifestToFragment(manifest)!;
    assert.ok(graph,item.model);
    const node=graph.nodes.find(n=>n.id==='generation')!;
    assert.deepEqual(authority.providerDeclarationForNode(node,graph),{provider:item.type==='model-3d'?'seedance-nz-3d':'seedance-nz',model:item.model});
    for(const edge of graph.edges) {
      const from=graph.nodes.find(n=>n.id===edge.source);
      const to=graph.nodes.find(n=>n.id===edge.target);
      assert.ok(isConnectionValid(from as any,to as any,{sourceHandle:edge.sourceHandle,targetHandle:edge.targetHandle}),`${item.model}: ${edge.id}`);
    }
  }
});
