'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const { buildVideo, contract: { video: { flux31, ltxSubtitle } } } = require('../backend/src/providers/dec06Media');
const { buildDec06VideoPayload } = require('../backend/src/providers/seedanceNz');
const base = 'https://fixture.example';
const flux = (extra = {}) => buildVideo({ model: flux31.model, prompt: 'paper sculpture', ...extra });

test('FLUX 3.1 uses an independent wire contract and three modes', () => {
  assert.deepEqual(flux().payload, { model: flux31.model, prompt: 'paper sculpture', seconds: '5', metadata: {
    generation_type: 'text', resolution: '720p', quality: 'high',
  } });
  assert.equal(flux({ images: ['a'] }).taskType, 'i2v');
  assert.equal(flux({ images: ['a', 'b'] }).taskType, 'r2v');
  assert.equal(flux({ audios: ['a'] }).taskType, 'r2v');
  assert.equal(flux({ images: ['a'], generation_type: 'reference' }).taskType, 'r2v');
  const mixed = flux({ images: Array(6).fill('a'), audios: ['b'], videos: ['c'], seconds: 20, resolution: '4K', quality: 'low', ratio: '9:21' });
  assert.deepEqual(mixed.payload.metadata, { generation_type: 'reference', resolution: '4K', quality: 'low', ratio: '9:21' });
  for (const extra of [
    { prompt: '' }, { prompt: '图'.repeat(10001) }, { seconds: 4 }, { seconds: 21 }, { resolution: 'hd' }, { ratio: 'auto' },
    { generate_audio: false }, { seed: 0 }, { draft: true }, { negative_prompt: 'x' }, { last_frame_url: 'x' },
    { images: ['a'], generation_type: 'text' }, { images: ['a', 'b'], generation_type: 'frame' },
    { generation_type: 'reference' }, { images: Array(8).fill('a'), audios: ['b'] },
  ]) assert.throws(() => flux(extra), { status: 400 });
});

test('LTX sends a single source URL, with 5–20 seconds checked before uploading', async () => {
  const model = ltxSubtitle.model;
  const clip = 'data:video/mp4;base64,' + Buffer.from('0000ftyp00000000000000000').toString('base64');
  let uploads = 0;
  const options = { baseUrl: base, uploadIntervalMs: 0, uploadCacheTtlMs: 0,
    fetchImpl: async (url, init) => {
      uploads++;
      assert.equal(url, base + '/v1/files/upload');
      assert.equal(init.method, 'POST');
      return Response.json({ url: base + '/staged.mp4' });
    },
  };
  for (const invalid of [{ videos: [] }, { videos: [clip, clip] }, { videos: [clip], images: ['pic'] }, { videos: [clip], prompt: 'x' }]) {
    assert.throws(() => buildVideo({ model, ...invalid }), { status: 400 });
  }
  for (const duration of [4.99, 20.01, NaN]) {
    await assert.rejects(buildDec06VideoPayload({ model, videos: [clip] }, 'fixture', {
      ...options, fashVsrProbe: () => ({ width: 640, height: 360, duration }),
    }), { code: 'LTX_SUBTITLE_DURATION' });
  }
  assert.equal(uploads, 0);
  for (const duration of [5, 20]) {
    const result = await buildDec06VideoPayload({ model, videos: [clip] }, 'fixture', {
      ...options, fashVsrProbe: () => ({ width: 640, height: 360, duration }),
    });
    assert.deepEqual(result.payload, { model, metadata: { video_url: [base + '/staged.mp4'] } });
  }
  assert.equal(uploads, 2);
});

test('saved fragments have consistent topology, blank media slots and no secrets', () => {
  for (const [stem, model, kind, sources] of [
    [ltxSubtitle.model, ltxSubtitle.model, undefined, ['video']],
    ['flux-3.1-video-text', flux31.model, 'text', []],
    ['flux-3.1-video-frame', flux31.model, 'frame', ['image']],
    ['flux-3.1-video-reference', flux31.model, 'reference', ['image', 'video', 'audio']],
  ]) {
    const raw = fs.readFileSync(`docs/workflows/${stem}.json`, 'utf8');
    assert.doesNotMatch(raw, /https?:|api.?key|task.?id|data:video/i);
    const w = JSON.parse(raw), node = w.nodes.find(x => x.id === 'generation');
    assert.equal(node.data.model, model);
    assert.equal(node.data.flux31Mode, kind);
    assert.equal(w.nodeCount, w.nodes.length);
    assert.equal(w.edgeCount, w.edges.length);
    const ids = new Set(w.nodes.map(x => x.id));
    assert.ok(w.edges.every(x => ids.has(x.source) && ids.has(x.target)));
    assert.deepEqual(w.nodes.filter(x => x.type === 'upload').map(x => x.data.uploadType), sources);
  }
});
