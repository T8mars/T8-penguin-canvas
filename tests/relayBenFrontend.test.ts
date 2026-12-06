import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relay, ben } from '../backend/src/shared/relayBenContract.json';
import runtime from '../backend/src/shared/creativeModelCatalog.json';
import { getNodeInputs, getNodeOutputs, isConnectionValid, resolveNodeConnectionPorts } from '../src/config/portTypes';
import { IMAGE_MODELS, VIDEO_MODELS, videoModelsForSource } from '../src/providers/models';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { buildDec06ImageRequest, buildDec06VideoRequest } from '../src/utils/dec06Media';
import { workflowManifestToFragment } from '../src/utils/workflowResource';

const mediaNode = (type: 'image' | 'video', model: string) => ({ id: 'g', type, position: { x: 0, y: 0 }, data: { model } });
const upload = (uploadType: string) => ({ id: 'u', type: 'upload', position: { x: 0, y: 0 }, data: { uploadType } });

test('BEN is an image family and RelayVSR is a budget-house video family', () => {
  assert.ok(videoModelsForSource('seedance-nz').some(f => f.id === relay.family && f.apiModelOptions[0].value === relay.model));
  assert.ok(!videoModelsForSource('zhenzhen').some(f => f.id === relay.family));
  assert.ok(!VIDEO_MODELS.some(f => f.apiModelOptions.some(opt => opt.value === ben.model)));
  assert.ok(IMAGE_MODELS.some(f => f.tabLabel === 'BEN' && f.id === ben.model));
  assert.equal(VIDEO_MODELS.find(item => item.id === 'fashvsr-video-upscale')?.apiModelOptions[0].value, 'FlashVSR_video_upscale');
  assert.ok(!runtime.video.some(item => item.model === ben.model));
  const row = runtime.image.find(item => item.model === ben.model)!;
  assert.equal(row.provider, 'seedance-nz');
  assert.equal((row.parameters as Record<string, unknown>).endpoint, '/v1/image/generations');
  assert.deepEqual((row.parameters as Record<string, unknown>).outputKinds, ['image']);
});

test('BEN only accepts one image and RelayVSR only one video; other ports remain', () => {
  const image = mediaNode('image', ben.model);
  const video = mediaNode('video', relay.model);
  assert.deepEqual(getNodeInputs(image), ['image']);
  assert.deepEqual(getNodeOutputs(image), ['image']);
  assert.deepEqual(getNodeInputs(video), ['video']);
  assert.deepEqual(getNodeOutputs(video), ['video']);
  assert.equal(resolveNodeConnectionPorts(image).inputs[0]?.maxConnections, 1);
  assert.equal(resolveNodeConnectionPorts(video).inputs[0]?.maxConnections, 1);
  assert.deepEqual(getNodeOutputs(mediaNode('video', 'grok-video-3')), ['video']);
  assert.ok(isConnectionValid(upload('image'), image));
  assert.ok(!isConnectionValid(upload('video'), image));
  assert.ok(!isConnectionValid(upload('image'), video));
});

test('typed workflows import without credentials and recovery uses the original task', () => {
  for (const spec of [relay, ben]) {
    const raw = readFileSync(new URL('../docs/workflows/' + spec.model + '.json', import.meta.url), 'utf8');
    const graph = workflowManifestToFragment(JSON.parse(raw))!;
    assert.equal(graph.nodes.find(n => n.id === 'generation')?.type, spec === ben ? 'image' : 'video');
    assert.doesNotMatch(raw, /api.?key|taskId|https?:\/\//i);
    for (const edge of graph.edges) assert.ok(isConnectionValid(
      graph.nodes.find(n => n.id === edge.source) as any, graph.nodes.find(n => n.id === edge.target) as any,
    ));
    const desc = inferRunRecoveryDescriptor({ provider: 'seedance-nz', model: spec.model, taskId: 'original' });
    assert.equal(desc?.kind, spec === ben ? 'seedream-nz' : 'media-dec06');
  }
  const media = { images: [], videos: ['local.mp4'], audios: [] };
  assert.equal(buildDec06VideoRequest(relay.model, 'ignored', 0, '', '', {}, media).detail, undefined);
  assert.equal(buildDec06VideoRequest(relay.model, 'ignored', 0, '', '', { relayVsrDetail: 0.9 }, media).detail, 0.9);
  assert.deepEqual(buildDec06ImageRequest(ben.model, 'ignored', ['local.png'], { dec06Resolution: '4k' }), { model: ben.model, images: ['local.png'] });
});
