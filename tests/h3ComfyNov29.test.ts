import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import H3ComfyControls from '../src/components/nodes/H3ComfyControls';
import { H3_TURBO, buildH3VideoRequest } from '../src/utils/h3Turbo';
import { VIDEO_MODELS } from '../src/providers/models';
import { workflowManifestToFragment } from '../src/utils/workflowResource';
import { historyVideoBasicSettings } from '../src/utils/historyVideoBasicSettings';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import i18n from '../src/i18n';
import history from '../backend/src/shared/generationHistoryInputContract.json';

const require = createRequire(import.meta.url);
const { CASES, workflow } = require('../scripts/generate-h3-comfy-nov29-workflows.cjs');
const { fisher, tdRef, jyWuxia, video } = H3_TURBO.contract;
const specs = [fisher, tdRef, jyWuxia];
const base = { prompt: 'A mascot performs a ribbon dance.' };

test('H3 Fisher, TD and JY use the published limits and do not inherit other H3 options', () => {
  assert.deepEqual(specs.map(s => [s.minImages,s.maxImages,s.resolutions]), [
    [0,6,['672p','736p','768p']], [0,9,['480p','672p','736p','768p']], [1,9,['480p','768p','1088p','1440p']],
  ]);
  const family=VIDEO_MODELS.find(m=>m.id===video.model)!;
  assert.equal(family.kind,'h3-lowprice');
  assert.equal(family.apiModelOptions?.[0].value,video.model);
  for (const spec of specs) {
    const selected = family.apiModelOptions!.find(m=>m.value===spec.model)!;
    assert.deepEqual(selected.resolutions,spec.resolutions);
    assert.deepEqual(selected.durations,Array.from({length:13},(_,i)=>i+3));
    const min = Array(spec.minImages).fill('reference');
    const request = { ...base, model:spec.model, images:min };
    assert.deepEqual(H3_TURBO.build(request).metadata,{resolution:'768p',ratio:'16:9'});
    for (const resolution of spec.resolutions) for (const ratio of spec.ratios) {
      assert.doesNotThrow(()=>H3_TURBO.build({...request,resolution,ratio,seconds:'3'}));
    }
    const images = Array(spec.maxImages).fill('reference'), audios = ['x','y','x'];
    const payload = H3_TURBO.build({...request,prompt:`Use <Picture ${spec.maxImages}> and <Audio 3>.`,images,audios,seconds:'15'});
    assert.deepEqual(payload.images,images);
    assert.deepEqual(payload.metadata.audio_urls,audios);
    for (const patch of [
      {images:[...images,'too many']},{audios:[...audios,'too many']},{videos:['mp4']},{seed:0},
      {seconds:'2'},{seconds:'16'},{seconds:3},{frames:124},{ratio:'21:9'},{resolution:'720p'},
      {prompt:'<Picture 99>'},{prompt:'<Audio 1>'},{wuxia:'true'},
    ]) assert.throws(()=>H3_TURBO.build({...request,...patch}),{status:400});
    if (spec !== jyWuxia) {
      assert.equal(H3_TURBO.build({...request,audios:['audio-only']}).images,undefined);
      assert.throws(()=>H3_TURBO.build({...request,wuxia:true}),{code:'wuxia'});
    }
  }
  assert.throws(()=>H3_TURBO.build({...base,model:jyWuxia.model,wuxia:false}),{code:'references'});
  const jy={...base,model:jyWuxia.model,images:['ref']};
  assert.equal(H3_TURBO.build({...jy,wuxia:false}).metadata.wuxia,undefined);
  assert.equal(H3_TURBO.build({...jy,wuxia:true}).metadata.wuxia,true);
});

test('each H3 example imports with correct authority, schema, history and exact original-task GET', async () => {
  const authority=require('../backend/src/collaboration/runIntentAuthority');
  const recovery=require('../backend/src/services/runRecovery');
  const catalog=require('../backend/src/shared/creativeModelCatalog.json').video;
  const videoFields=require('../backend/src/shared/canvasNodeSchema.json').types.find((r:any)=>r.type==='video').generation.allowedDataFields;
  assert.equal(videoFields.h3ComfyWuxia.type,'boolean');
  for (const item of CASES) {
    const raw=fs.readFileSync(new URL('../docs/workflows/'+item.model+'.json',import.meta.url),'utf8');
    assert.doesNotMatch(raw,/apiKey|https?:\/\/|taskId|sk-/i);
    const saved=JSON.parse(raw);
    assert.deepEqual(saved,workflow(item));
    const fragment=workflowManifestToFragment(saved)!;
    const node=fragment.nodes.find(n=>n.type==='video')!;
    const data=node.data as any;
    assert.equal(fragment.edges.filter(e=>e.target==='generate').length,item.audio?2:1);
    assert.deepEqual(authority.providerDeclarationForNode(node,fragment),{provider:'seedance-nz',model:item.model});
    const metadata=catalog.find((r:any)=>r.model===item.model&&r.provider==='seedance-nz').parameters;
    assert.equal(metadata.maxReferenceVideos,0);
    assert.equal(metadata.wuxiaModeField,item.wuxia?'h3ComfyWuxia':undefined);
    assert.equal(metadata.audioLimitPerFile,true);
    assert.equal(metadata.minimumReferenceImages,item.wuxia?1:0);
    const request=buildH3VideoRequest(item.model,item.prompt,['ref'],item.audio?['audio']:[],[],{...data,h3ComfySeed:123},3,item.resolution,item.ratio);
    assert.ok(!('seed' in request));
    assert.equal(H3_TURBO.build(request).metadata.wuxia,item.wuxia||undefined);
    const descriptor=inferRunRecoveryDescriptor({ provider:'seedance-nz',model:item.model,taskId:'original' })!;
    assert.equal(descriptor.kind,'h3-lowprice');
    assert.ok(descriptor.maxPolls*descriptor.pollIntervalMs>=15*60_000);
    const query=recovery.recoveryRequest('http://127.0.0.1:1',recovery.normalizeRunRecoveryDescriptor(descriptor));
    assert.equal(query.options.method,'GET');
    assert.equal(new URL(query.url).pathname,'/api/proxy/video/h3-lowprice/status/original');
    assert.equal(new URL(query.url).searchParams.get('model'),item.model);
    const fields={mainId:video.model,model:item.model,videoBuiltinSource:'seedance-nz',ratio:item.ratio,resolution:item.resolution,
      duration:3,seed:-1,providerSource:'zhenzhen',providerId:'',providerModel:'',...(item.wuxia?{h3ComfyWuxia:true}:{})};
    const read=historyVideoBasicSettings({historyResolvedInput:{basicSettings:fields,origin:'frontend-common-context',schema:history.videoInputContextSchema,
      prompt:item.prompt,localRefImages:[],localRefVideos:[],localRefAudios:[]}});
    if(item.wuxia) assert.equal(read?.h3ComfyWuxia,true);
  }
});

test('Wuxia action switch is exclusive and renders in both languages', async () => {
  for (const [language,label] of [['zh-CN','启用武戏动作模式'],['en-US','Enable Wuxia action mode']]) {
    await i18n.changeLanguage(language);
    for (const spec of specs) {
      const html=renderToStaticMarkup(createElement(H3ComfyControls,{model:spec.model,data:{h3ComfyWuxia:true},update(){}}));
      assert.equal(html.includes(label),spec===jyWuxia);
      assert.equal(html.includes('type="checkbox"'),spec===jyWuxia);
      assert.doesNotMatch(html,/type="number"|h3Turbo:/);
    }
  }
});
