'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { relay, ben, buildVideo, buildImage, validateRelayProbe } = require('../backend/src/providers/dec06Media');
const provider = require('../backend/src/providers/seedanceNz');
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority');
const { normalizeRunRecoveryDescriptor, normalizeRecoveryPayload, recoveryRequest } = require('../backend/src/services/runRecovery');

const fakeMp4 = 'data:video/mp4;base64,' + Buffer.from('000000186674797069736f6d0000020069736f6d6d703431', 'hex').toString('base64');
const png = async (width = 256) => 'data:image/png;base64,' + (await require('sharp')({
  create: { width, height: 256, channels: 3, background: 'red' },
}).png().toBuffer()).toString('base64');

test('RelayVSR sends only the declared fields and defaults detail on the server', async () => {
  const request = { model: relay.model, videos: [fakeMp4] };
  assert.deepEqual(buildVideo(request).payload, { model: relay.model, metadata: {} });
  assert.equal(buildVideo({ ...request, detail: 0.9 }).payload.metadata.detail, 0.9);
  for (const input of [{ detail: .49 }, { detail: 1.01 }, { detail: '0.75' }, { seconds: 6 }, { prompt: 'x' }, { images: ['x'] }, { videos: [] }]) {
    assert.throws(() => buildVideo({ ...request, ...input }), { status: 400 });
  }
  const calls = [];
  const options = { baseUrl: 'https://fixture.example', uploadIntervalMs: 0, uploadCacheTtlMs: 0,
    fashVsrProbe: () => ({ width: 640, height: 360, duration: 3, fps: 24 }),
    fetchImpl: async (url, init) => {
      calls.push(url);
      if (url.endsWith('/files/upload')) return Response.json({ url: 'https://fixture.example/input.mp4' });
      assert.deepEqual(JSON.parse(init.body), { model: relay.model, metadata: { video_url: ['https://fixture.example/input.mp4'], detail: .9 } });
      return Response.json({ task_id: 'relay-original' });
    },
  };
  assert.equal((await provider.submitDec06VideoTask({ ...request, detail: .9 }, 'test-only', options)).taskId, 'relay-original');
  assert.deepEqual(calls, ['https://fixture.example/v1/files/upload', 'https://fixture.example/v1/video/generations']);
});

test('RelayVSR rejects disallowed input before upload and applies documented high-resolution duration gates', async () => {
  assert.doesNotThrow(() => validateRelayProbe({ width: 1080, height: 1920, fps: 30, duration: 21 }));
  for (const probe of [
    { width: 1922, height: 1080, fps: 24, duration: 3 },
    { width: 640, height: 360, fps: 31, duration: 3 },
    { width: 640, height: 360, fps: 0, duration: 3 },
    { width: 640, height: 360, fps: 24, duration: 61 },
    { width: 1920, height: 1080, fps: 24, duration: 26.1 },
    { width: 1280, height: 720, fps: 30, duration: 49 },
  ]) {
    await assert.rejects(provider.buildDec06VideoPayload({ model: relay.model, videos: [fakeMp4] }, 'fixture', {
      fashVsrProbe: () => probe, fetchImpl: () => assert.fail('should not upload'),
    }), { status: 400 });
  }
});

test('BEN3 only submits one supported image and uses the image task endpoint', async () => {
  for (const input of [{ images: [] }, { images: ['one', 'two'] }, { images: ['one'], prompt: 'unused' }, { images: ['one'], n: 1 }]) {
    assert.throws(() => buildImage({ model: ben.model, ...input }), { status: 400 });
  }
  await assert.rejects(provider.buildImagePayload({ model: ben.model, images: [await png(255)] }, 'fixture', {
    fetchImpl: () => assert.fail('should not upload'),
  }), { code: 'BEN3_IMAGE_SIZE' });
  const setup = { baseUrl: 'https://fixture.example', uploadIntervalMs: 0, uploadCacheTtlMs: 0, fetchImpl: async (url, init) => {
    if (url.endsWith('/files/upload')) return Response.json({ url: 'https://fixture.example/in.png' });
    assert.equal(url, 'https://fixture.example/v1/image/generations');
    assert.deepEqual(JSON.parse(init.body), { model: ben.model, images: ['https://fixture.example/in.png'] });
    return Response.json({ task_id: 'ben-original' });
  } };
  assert.equal((await provider.submitImageTask({ model: ben.model, images: [await png()] }, 'fixture', setup)).taskId, 'ben-original');
  await assert.rejects(provider.queryImageTask('ben-original', 'fixture', { ...setup, model: ben.model, fetchImpl: async () => Response.json({
    data: { model: 'not-ben3', status: 'SUCCESS' },
  }) }), { code: 'BEN3_MODEL_MISMATCH' });
});

test('both models use budget Provider authority; BEN recovery materializes image, not video', () => {
  for (const spec of [relay, ben]) {
    assert.deepEqual(providerDeclarationForNode({ id: 'node', type: spec === ben ? 'image' : 'video', data: { model: spec.model, mainId: spec.family } }),
      { provider: 'seedance-nz', model: spec.model });
  }
  const pinned = normalizeRunRecoveryDescriptor({ version: 1, kind: 'seedream-nz', taskId: 'original/task', model: ben.model });
  const request = recoveryRequest('http://localhost', pinned);
  assert.equal(request.url, 'http://localhost/api/proxy/image/seedance-nz/status/original%2Ftask?model=' + ben.model);
  assert.equal(request.options.method, 'GET');
  assert.deepEqual(normalizeRecoveryPayload({ data: { status: 'completed', urls: ['/output/ben.png'] } }, pinned).outputs.map(item => item.kind), ['image']);
  const video = normalizeRunRecoveryDescriptor({ version: 1, kind: 'media-dec06', taskId: 'original', model: relay.model });
  assert.equal(recoveryRequest('http://localhost', video).options.method, 'GET');
});
