import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import spec from '../backend/src/shared/happyWanContract.json';
import { buildHappyWanPayload, happyWanProfile } from '../backend/src/shared/happyWanContract.mjs';
import { videoModelsForSource } from '../src/providers/models';
import { workflowManifestToFragment } from '../src/utils/workflowResource';
import { buildRunPreflightDiagnostics } from '../src/utils/runPreflightContext';
import { submitHappyWanVideo, queryHappyWanVideo } from '../src/services/generation';
import { resolveNodeConnectionPorts } from '../src/config/portTypes';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import i18n from '../src/i18n/index';
import HappyWanControls from '../src/components/nodes/HappyWanControls';

const require = createRequire(import.meta.url);
const provider = require('../backend/src/providers/seedanceNz.js');
const { recoveryRequest, normalizeRunRecoveryDescriptor } = require('../backend/src/services/runRecovery.js');
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority.js');
const { generatedWorkflows } = require('../scripts/generate-happywan-workflows.cjs');
const root = new URL('../docs/workflows/', import.meta.url);
const image = 'image-fixture';
const video = 'video-fixture';
const audio = 'audio-fixture';
const request = (model: string) => ({ model, prompt: ' A yellow square. ' });
const node = (model: string) => ({ id:'node', type:'video', position:{x:0,y:0}, data: { model, mainId: 'happywan', videoBuiltinSource: 'seedance-nz', providerSource:'zhenzhen' } });

for (const model of spec.models) {
  test(model + ': model selection, request, ports, authority, recovery and saved workflow agree', () => {
    const profile = happyWanProfile(spec, model)!;
    const option = videoModelsForSource('seedance-nz').find(family => family.id === 'happywan')?.apiModelOptions.find(item => item.value === model);
    assert.ok(option);
    assert.equal(option.maxRefImages, profile.images);
    assert.equal(option.maxRefVideos, profile.videos);
    assert.equal(option.maxRefAudios, profile.audios);
    assert.equal(option.durations?.includes(-1), profile.prime);
    assert.equal(videoModelsForSource('zhenzhen').some(family => family.id === 'happywan'), false);
    const inputs = profile.mode === 't2v' ? {} : profile.mode === 'i2v' ? { images: [image, image] } : { images: [image], videos: [video], audios: [audio] };
    const built = buildHappyWanPayload(spec, { ...request(model), ...inputs });
    assert.equal(built.payload.model, model);
    assert.equal(built.payload.seconds, '5');
    assert.equal(built.payload.prompt, 'A yellow square.');
    assert.equal(built.payload.metadata.reference_task_type, profile.mode === 'r2v' ? 'reference' : undefined);
    assert.deepEqual(built.references.images, 'images' in inputs ? inputs.images : []);
    const ports = resolveNodeConnectionPorts(node(model));
    assert.deepEqual(ports.inputs[0].kinds.filter(kind => ['text','image','video','audio'].includes(kind)).sort(), [...profile.inputKinds].sort());
    assert.equal(providerDeclarationForNode(node(model)).model, model);
    assert.equal(providerDeclarationForNode(node(model)).provider, 'seedance-nz');
    const descriptor = inferRunRecoveryDescriptor({ provider:'seedance-nz', model, taskId:'fixture-task' });
    assert.equal(descriptor?.kind, 'happywan');
    assert.ok(normalizeRunRecoveryDescriptor(descriptor));
    const recovered = recoveryRequest('http://127.0.0.1:54321', descriptor);
    assert.equal(recovered.url, 'http://127.0.0.1:54321/api/proxy/video/happywan/status/fixture-task?model=' + model);
    assert.equal(recovered.options?.method || 'GET', 'GET');
    const saved = JSON.parse(readFileSync(new URL(model + '.json', root), 'utf8'));
    const fragment = workflowManifestToFragment(saved);
    assert.ok(fragment);
    const activeNode = fragment.nodes.find(item => item.type === 'video')!;
    const preflight = (key: string) => buildRunPreflightDiagnostics({ nodes: [activeNode], edges: [], executionNodeIds: [activeNode.id], projectId: 'fixture', settings: { zhenzhenApiKey: 'other', zhenzhenSd2ApiKey: key, advancedProviders: [] } as any, assets: [], providersComplete: true, policy: null });
    assert.ok(preflight('').capability.some(row => row.ruleId === 'provider.seedance-nz-credential-missing'));
    assert.ok(!preflight('valid-fixture-key').capability.some(row => row.ruleId.includes('credential-missing')));
    assert.equal(saved.nodes.find((entry: any) => entry.type === 'video').data.model, model);
  });
}

test('edit requires adaptive ratio and automatic source duration; extend only Prime; no undocumented fields', () => {
  const s = request('happywan-standard-r2v');
  const p = request('happywan-global-prime-r2v');
  assert.throws(() => buildHappyWanPayload(spec, {...s, operation:'extend', videos:[video]}), { code: 'happywan_operation' });
  assert.throws(() => buildHappyWanPayload(spec, {...p, operation:'edit', ratio:'16:9', videos:[video]}), { code: 'happywan_ratio' });
  assert.throws(() => buildHappyWanPayload(spec, {...p, operation:'edit', duration:2, videos:[video]}), { code: 'happywan_duration' });
  assert.throws(() => buildHappyWanPayload(spec, {...p, operation:'extend', images:[image]}), { code: 'happywan_video' });
  assert.throws(() => buildHappyWanPayload(spec, {...s, duration:-1, images:[image]}), { code: 'happywan_duration' });
  const edit = buildHappyWanPayload(spec, {...s, operation:'edit', videos:[video]});
  assert.equal(edit.payload.seconds, undefined);
  assert.deepEqual(edit.payload.metadata, { ratio:'adaptive', resolution:'720p', generate_audio:true, reference_task_type:'edit', duration:-1 });
  const extend = buildHappyWanPayload(spec, {...p, operation:'extend', duration:45, videos:[video]});
  assert.equal(extend.payload.seconds, '45');
  assert.equal(extend.payload.metadata.reference_task_type, 'extend');
  assert.equal(buildHappyWanPayload(spec, {...request('happywan-global-prime-t2v'), duration:-1}).payload.metadata.duration, -1);
});

test('wrong media types, missing material, overflow, prompt and duration fail closed before submit', () => {
  assert.throws(() => buildHappyWanPayload(spec, {...request('happywan-standard-t2v'), images:[image]}), {code:'happywan_references'});
  assert.throws(() => buildHappyWanPayload(spec,request('happywan-standard-i2v')), {code:'happywan_frame'});
  assert.throws(() => buildHappyWanPayload(spec,request('happywan-standard-r2v')), {code:'happywan_reference'});
  assert.throws(() => buildHappyWanPayload(spec,{...request('happywan-standard-r2v'), images:Array(51).fill(image)}), {code:'happywan_references'});
  assert.throws(() => buildHappyWanPayload(spec,{...request('happywan-standard-t2v'), duration:46}), {code:'happywan_duration'});
  assert.throws(() => buildHappyWanPayload(spec,{...request('happywan-standard-t2v'), prompt:'😀'.repeat(20_001)}), {code:'happywan_prompt'});
});

test('production submit uses POST once and queries original task through GET', async () => {
  const calls: Array<{url: string, method: string, body?: string}> = [];
  const model = 'happywan-global-prime-t2v';
  const fetchImpl = async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({url,method,body: typeof init.body === 'string' ? init.body : undefined});
    return Response.json(method === 'POST' ? {task_id:'fixture-task'} : {data:{status:'SUCCESS',model,result_url:'https://example.com/fake.mp4'}});
  };
  const accepted = await provider.submitHappyWanVideoTask({...request(model),duration:-1,generateAudio:false}, 'local-api-test-secret', {fetchImpl});
  const result = await provider.queryHappyWanVideoTask(accepted.taskId, 'local-api-test-secret', {model, fetchImpl});
  assert.equal(result.status, 'succeeded');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, 'POST');
  assert.match(calls[0].url, /\/v1\/video\/generations$/);
  assert.deepEqual(JSON.parse(calls[0].body!), {model,prompt:'A yellow square.',metadata:{ratio:'adaptive',resolution:'720p',generate_audio:false,duration:-1}});
  assert.equal(calls[1].method, 'GET');
  assert.match(calls[1].url, /\/v1\/video\/generations\/fixture-task$/);
  await assert.rejects(provider.queryHappyWanVideoTask(accepted.taskId,'local-api-test-secret',{model:'magi-2',fetchImpl}));
  assert.equal(calls.length, 2);
});

test('all 18 templates round-trip and validate their intended inputs without private values', () => {
  const workflows = generatedWorkflows();
  assert.equal(workflows.length, 18);
  for (const generated of workflows) {
    const json = readFileSync(new URL(generated.title + '.json',root),'utf8');
    const saved = JSON.parse(json);
    assert.deepEqual(saved, generated);
    assert.ok(workflowManifestToFragment(saved));
    assert.doesNotMatch(json, /apiKey|taskId|https?:\/\/|authorization|Bearer/i);
    const d = saved.nodes.find((entry: any) => entry.type === 'video').data;
    const inputs = (kind: string) => saved.nodes.filter((entry: any) => entry.data.uploadType === kind).map((entry: any) => entry.id);
    assert.doesNotThrow(() => buildHappyWanPayload(spec, {
      model:d.model,prompt:d.prompt,duration:d.duration,ratio:d.ratio,resolution:d.resolution,
      generateAudio:d.happyWanGenerateAudio,operation:d.happyWanOperation,
      images:inputs('image'),videos:inputs('video'),audios:inputs('audio'),
    }));
  }
});

test('rendered controls are bilingual and only Prime reference offers Extend', async () => {
  const render = (model: string) => {
    const p = happyWanProfile(spec, model)!;
    return renderToStaticMarkup(createElement(HappyWanControls, { ...p, operation:p.operations[0], generateAudio:true, update:()=>{} }));
  };
  await i18n.changeLanguage('zh-CN');
  assert.match(render('happywan-prime-r2v'), /延长视频/);
  assert.doesNotMatch(render('happywan-standard-r2v'), /value="extend"/);
  assert.doesNotMatch(render('happywan-standard-t2v'), /<select/);
  await i18n.changeLanguage('en-US');
  assert.match(render('happywan-global-standard-i2v'), /first frame/);
  assert.match(render('happywan-global-standard-i2v'), /Generate audio/);
  await i18n.changeLanguage('zh-CN');
});


test('frontend submits with run ownership and folds recovery into the original GET route', async (t) => {
  const model = spec.models[5];
  const calls: Array<{url:string;init?:RequestInit}> = [];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    calls.push({url:String(url),init});
    return Response.json({success:true,data: init?.method === 'POST' ? {taskId:'retained-task',model} : {status:'succeeded'}});
  });
  const controller = new AbortController();
  await submitHappyWanVideo({...request(model),operation:'reference',images:[image]}, {submissionKey:'fixture-ownership',signal:controller.signal});
  await queryHappyWanVideo('retained-task',model,{signal:controller.signal});
  assert.equal(calls[0].url,'/api/proxy/video/happywan/submit');
  assert.equal(calls[0].init?.method,'POST');
  assert.equal(calls[0].init?.signal,controller.signal);
  assert.equal(JSON.parse(String(calls[0].init?.body)).operation,'reference');
  assert.equal(calls[1].url,'/api/proxy/video/happywan/status/retained-task?model='+model);
  assert.equal(calls[1].init?.method ?? 'GET','GET');
});

test('provider rejects a wrong reference video cadence or total audio length before production POST', async () => {
  const mp4 = 'data:video/mp4;base64,' + Buffer.from('1234ftypfixture').toString('base64');
  const wav = 'data:audio/wav;base64,' + Buffer.from('RIFF1234WAVEfixture').toString('base64');
  const model = spec.models[5];
  const calls: string[] = [];
  const fetchImpl = async (url: string) => {
    calls.push(url);
    return Response.json({ url:'https://example.com/media.wav' });
  };
  await assert.rejects(provider.submitHappyWanVideoTask({...request(model),videos:[mp4]}, 'local-api-test-secret', {
    fetchImpl, fashVsrProbe:()=>({width:640,height:360,fps:23,duration:3}),
  }), {code:'HAPPYWAN_VIDEO_FPS'});
  assert.deepEqual(calls,[]);
  await assert.rejects(provider.submitHappyWanVideoTask({...request(model),audios:[wav,wav]}, 'local-api-test-secret', {
    fetchImpl, seedance25DurationProbe:()=>25, uploadIntervalMs:0,
  }), {code:'HAPPYWAN_MEDIA_DURATION'});
  assert.ok(calls.length === 1 && calls[0].endsWith('/v1/files/upload'));
});
