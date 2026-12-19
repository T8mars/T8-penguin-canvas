import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import contract from '../backend/src/shared/dec06MediaContract.json';
import catalog from '../backend/src/shared/creativeModelCatalog.json';
import { IMAGE_MODELS, VIDEO_MODELS, FASHVSR_VIDEO_UPSCALE_MODEL, videoModelsForSource, isZhenzhenBudgetImageModel } from '../src/providers/models';
import { buildDec06ImageRequest, buildDec06VideoRequest, dec06ImageModels, dec06VideoModels } from '../src/utils/dec06Media';
import { buildWhisperTranscribeRequestBody, submitDec06Video, queryDec06Video } from '../src/services/generation';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { workflowManifestToFragment } from '../src/utils/workflowResource';
import { isConnectionValid } from '../src/config/portTypes';

const require = createRequire(import.meta.url);
const authority = require('../backend/src/collaboration/runIntentAuthority');
const { cases } = require('../scripts/generate-dec06-media-workflows.cjs');
const { image: I, video: V, transcribe } = contract;

test('registries keep Flux and non-plus FlashVSR defaults while confining new models to the budget house', () => {
  const flux = IMAGE_MODELS.find(m => m.tabLabel === 'Flux')!;
  assert.equal(flux.apiModel, 'flux-3-image');
  assert.equal(flux.apiModelOptions.at(-1)?.value, I.flux);
  assert.ok(dec06ImageModels.every(isZhenzhenBudgetImageModel));
  assert.deepEqual(IMAGE_MODELS.filter(m => m.paramKind === 'dec06-image' && m.tabLabel !== 'Ideogram').map(m => m.tabLabel), ['RMBG', 'Kandinsky', '顶级图像放大', 'Recraft', 'BEN']);
  const flash = VIDEO_MODELS.find(m => m.id === 'fashvsr-video-upscale')!;
  assert.deepEqual(flash.apiModelOptions.map(m => m.value), [FASHVSR_VIDEO_UPSCALE_MODEL, V.flash]);
  for (const model of dec06VideoModels) {
    const has = (source: 'seedance-nz' | 'zhenzhen') => videoModelsForSource(source).some(family => family.apiModelOptions.some(row => row.value === model));
    assert.ok(has('seedance-nz'), model); assert.ok(!has('zhenzhen'), model);
  }
  for (const [expected, entries] of [[dec06ImageModels, catalog.image], [dec06VideoModels, catalog.video], [[transcribe], catalog.audio]] as const) {
    for (const model of expected) {
      const matches = entries.filter(entry => entry.model === model);
      assert.equal(matches.length, 1, model);
      assert.equal(matches[0].provider, 'seedance-nz');
    }
  }
});

test('new controls serialize only model-specific settings and leave old Whisper unchanged', () => {
  const settings = { dec06AspectRatio: '2:1', dec06Resolution: '2.5K', dec06Format: 'png', dec06Seed: 0 };
  assert.deepEqual(buildDec06ImageRequest(I.recraft, 'line art', [], settings),
    { model: I.recraft, prompt: 'line art', aspect_ratio: '2:1' });
  assert.deepEqual(buildDec06ImageRequest(I.kandinsky, 'unused', ['src'], settings),
    { model: I.kandinsky, images: ['src'], resolution: '2k' });
  assert.equal(buildDec06ImageRequest(I.flux, 'edit', ['src'], settings).seed, 0);
  const media = { images: ['first', 'last'], videos: [], audios: [] };
  assert.equal(buildDec06VideoRequest(V.vivix[1], 'move', 5, '16:9', '720p', { vivixMode: 'frame' }, media).generation_type, 'frame');
  assert.equal(buildDec06VideoRequest(V.pixverse[0], 'move', 1, '3:2', '360p', {}, media).ratio, undefined);
  assert.deepEqual(buildDec06VideoRequest(V.flash, 'unused', 0, '', '', {}, { ...media, images: [], videos: ['clip'] }),
    { model: V.flash, images: [], videos: ['clip'], audios: [] });
  assert.deepEqual(buildWhisperTranscribeRequestBody({ audioUrl: 'src', language: 'en', diarize: true }),
    { audioUrl: 'src', model: 'whisper-1', response_format: 'json' });
});

test('frontend transports use the fixed submit/status routes and keep original task recovery identity', async t => {
  const calls: { url: string; options?: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, options?: RequestInit) => {
    calls.push({ url, options }); return Response.json({ success: true, data: { taskId: 'task/x', status: 'pending' } });
  });
  const model = V.vivix[0];
  await submitDec06Video(buildDec06VideoRequest(model, 'test', 5, '16:9', '720p', {}, { images: [], videos: [], audios: [] }), { submissionKey: 'fixture-submission-key' });
  await queryDec06Video('task/x', model);
  assert.deepEqual(calls.map(c => c.url), ['/api/proxy/video/media-dec06/submit', '/api/proxy/video/media-dec06/status/task%2Fx?model=' + model]);
  assert.equal(new Headers(calls[0].options?.headers).get('x-t8-provider-submission'), 'fixture-submission-key');
  assert.equal(calls[1].options?.method, undefined);
  assert.equal(inferRunRecoveryDescriptor({ provider: 'seedance-nz', model, taskId: 'task/x' })?.kind, 'media-dec06');
  assert.equal(inferRunRecoveryDescriptor({ provider: 'seedance-nz', model: I.rmbg, taskId: 'task/x' })?.kind, 'seedream-nz');
});

test('fourteen workflow files import with valid connections, exact declared identities, and no credentials', () => {
  assert.equal(cases.length, 14);
  for (const item of cases) {
    const raw = readFileSync(new URL('../docs/workflows/' + item.model + '.json', import.meta.url), 'utf8');
    assert.doesNotMatch(raw, /api.?key|bindingToken|requestId|taskId|https?:\/\//i);
    const graph = workflowManifestToFragment(JSON.parse(raw))!;
    const node = graph.nodes.find(n => n.id === 'generation')!;
    assert.deepEqual(authority.providerDeclarationForNode(node, graph), { provider: 'seedance-nz', model: item.model });
    for (const edge of graph.edges) assert.ok(isConnectionValid(
      graph.nodes.find(n => n.id === edge.source) as any, graph.nodes.find(n => n.id === edge.target) as any,
      { sourceHandle: edge.sourceHandle, targetHandle: edge.targetHandle },
    ), item.model + ': ' + edge.id);
  }
});
