'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const provider = require('../backend/src/providers/seedanceNz');
const { buildVideo, contract: { sd } } = require('../backend/src/providers/dec19Media');
const { image: { wonder } } = require('../backend/src/shared/dec06MediaContract.json');
const { portrait, ratios } = require('../backend/src/shared/mossImageContract.json');
const key = 'fixture';
const picture = async (width = 128, height = 128, channels = 3) => 'data:image/png;base64,' +
  (await sharp({ create: { width, height, channels, background: 'blue' } }).png().toBuffer()).toString('base64');
const fakeTransport = () => {
  const uploads = [];
  return { uploads, uploadIntervalMs: 0, uploadCacheTtlMs: 0, seedance25DurationProbe: () => 30,
    fetchImpl: async (url, options) => {
      assert.ok(url.endsWith('/files/upload'));
      const file = options.body.get('file');
      const link = 'https://example.test/' + uploads.length + '-' + file.type.split('/')[1];
      uploads.push(link);
      return Response.json({ url: link });
    } };
};

test('MOSS Portrait: text only, exact metadata, Unicode length and default 3:4', async () => {
  const opts = fakeTransport(), model = portrait.model;
  const request = input => provider.buildImagePayload({ model, prompt: ' studio ', ...input }, key, opts);
  for (const ratio of [undefined, ...ratios]) {
    assert.deepEqual((await request({ ratio, resolution: '4k', seed: 1 })).payload,
      { model, prompt: 'studio', metadata: { ratio: ratio || '3:4' } });
  }
  await request({ prompt: '🌅'.repeat(4000) });
  for (const bad of [{ prompt: ' ' }, { prompt: '🌅'.repeat(4001) }, { images: ['x'] }, { refImages: ['x'] }, { ratio: 'auto' }, { n: 2 }])
    await assert.rejects(request(bad));
  assert.deepEqual(opts.uploads, []);
});

test('Wonder requires one valid RGB image before any upload, unlike Kandinsky permits a source above target size', async () => {
  const opts = fakeTransport();
  const request = input => provider.buildImagePayload({ model: wonder, ...input }, key, opts);
  const png = await picture();
  for (const images of [[], [png, png], [await picture(63,64)], [await picture(641,64)], [await picture(128,128,4)]])
    await assert.rejects(request({ images }));
  await assert.rejects(request({images: [png], resolution:'8k'}));
  assert.deepEqual(opts.uploads, []);
  for (const resolution of [undefined, '4k']) {
    const result = await request({ images: [resolution ? png : await picture(2100, 250)], resolution, prompt:'unused', seed: 1 });
    assert.deepEqual(result.payload, { model: wonder, images: [opts.uploads.at(-1)], metadata: { resolution: resolution || '2k' } });
  }
});

test('MOSS / Wonder queries reject a mismatched result without another submit', async () => {
  for (const model of [portrait.model, wonder]) {
    await assert.rejects(provider.queryImageTask('task_fixture', key, { model, fetchImpl: async (_, init) => {
      assert.notEqual(init.method, 'POST');
      return Response.json({ data: { status: 'SUCCESS', model: 'other', result_url: 'https://example.test/result.png' } });
    } }), { code: 'IMAGE_MODEL_MISMATCH' });
  }
});

test('recovery only queries the original task and passes the expected model', () => {
  const { recoveryRequest } = require('../backend/src/services/runRecovery');
  for (const model of [portrait.model, wonder, sd.lowprice]) {
    const kind = model === sd.lowprice ? 'media-dec06' : 'seedream-nz';
    const request = recoveryRequest('http://localhost', { kind, model, taskId: 'only/this' });
    assert.equal(request.options.method, 'GET');
    assert.ok(request.url.endsWith('/status/only%2Fthis?model=' + model));
  }
});

const input = { model: sd.lowprice, prompt: 'A lighthouse' };
test('LowPrice: text or reference, no first/last/seed/auto/extend parameters', () => {
  assert.deepEqual(buildVideo({ ...input, seed: 33, return_last_frame:true, generate_audio:true, referenceTask:'extend' }).payload,
    { ...input, seconds: '5', metadata: { resolution: '720p', ratio: '16:9' } });
  for (const bad of [{prompt:' '}, {prompt:'x'.repeat(15001)}, {resolution:'4k'}, {ratio:'adaptive'},
    {seconds:-1},{seconds:3},{seconds:31},{seconds:4.5}]) assert.throws(() => buildVideo({...input,...bad}));
  for (const [kind, count] of [['images',30],['videos',10],['audios',10]]) {
    buildVideo({ ...input, [kind]: Array(count).fill('x') });
    assert.throws(() => buildVideo({ ...input, [kind]: Array(count + 1).fill('x') }), /count/);
  }
});

test('LowPrice keeps duplicate image slots, independent 30s audio/video limits, and legacy URL arrays', async () => {
  const png = await picture(), opts = fakeTransport();
  const video = 'data:video/mp4;base64,AAAAHGZ0eXBpc29tAAAAAGlzb20=';
  const audio = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAAAA';
  const data = { ...input, seconds:30, resolution:'1080p', ratio:'9:16', images:[png,png], videos:[video], audios:[audio] };
  const build = (fields, options = opts) => provider.buildDec06VideoPayload({ ...data, ...fields }, key, options);
  await assert.rejects(build({ videos:[video,video] }), {code:'SD26_REFERENCE_DURATION'});
  await assert.rejects(build({ audios:[audio,audio] }), {code:'SD26_REFERENCE_DURATION'});
  await assert.rejects(build({}, {...opts,seedance25DurationProbe:()=>1.9}), {code:'SD26_REFERENCE_DURATION'});
  assert.deepEqual(opts.uploads, []);
  const {payload} = await build({});
  assert.deepEqual(payload,{ ...input, seconds:'30', images:opts.uploads.slice(0,2),
    metadata:{ resolution:'1080p', ratio:'9:16', video_url:opts.uploads.slice(2,3), audio_urls:opts.uploads.slice(3,4) } });
  assert.equal(payload.images.length,2);
  assert.equal(payload.metadata.audio_urls.length,1);
});
