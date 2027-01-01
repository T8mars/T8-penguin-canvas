'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { contract: { image: I, video: V, transcribe }, buildImage, buildVideo, videoModels } = require('../backend/src/providers/dec06Media');
const provider = require('../backend/src/providers/seedanceNz');
const { normalizeRunRecoveryDescriptor, recoveryRequest } = require('../backend/src/services/runRecovery');
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority');

const png = async (size = 512) => 'data:image/png;base64,' + (await require('sharp')({
  create: { width: size, height: size, channels: 3, background: 'blue' },
}).png().toBuffer()).toString('base64');
const wave = 'data:audio/wav;base64,' + require('../backend/src/utils/pcmAudio').wrapPcm16Wav(Buffer.alloc(2048), 24000, 1).toString('base64');
const fixture = 'fixture-only';
const prompt = 'A ceramic cup';
const base = 'https://fixture.example';

test('image contracts do not silently change modes, dimensions, or field names', () => {
  assert.deepEqual(buildImage({ model: I.rmbg, images: ['source'] }).payload, { model: I.rmbg });
  assert.deepEqual(buildImage({ model: I.kandinsky, images: ['source'], resolution: '4k' }).payload, { model: I.kandinsky, metadata: { resolution: '4k' } });
  assert.deepEqual(buildImage({ model: I.recraft, prompt, size: '5:4' }).payload, { model: I.recraft, prompt, aspect_ratio: '5:4' });
  assert.deepEqual(buildImage({ model: I.flux, prompt, resolution: '2.5K', quality: 'low', output_format: 'png', seed: 0 }).payload,
    { model: I.flux, prompt, resolution: '2.5K', aspect_ratio: '1:1', quality: 'low', output_format: 'png', seed: 0 });
  for (const input of [
    { model: I.rmbg }, { model: I.kandinsky, images: ['1', '2'] }, { model: I.recraft, prompt, images: ['x'] },
    { model: I.recraft, prompt, quality: 'low' }, { model: I.flux, prompt, images: Array(11).fill('x') }, { model: I.flux, prompt, resolution: '3K' },
  ]) assert.throws(() => buildImage(input), { status: 400 });
});

test('image decoding and dimension gates precede upload or generation', async () => {
  const images = [await png()];
  const calls = [];
  const options = { baseUrl: base, uploadIntervalMs: 0, uploadCacheTtlMs: 0, fetchImpl: async (url, init) => {
    calls.push([url, init.method]);
    if (url.endsWith('/files/upload')) return Response.json({ url: base + '/staged.png' });
    assert.deepEqual(JSON.parse(init.body), { model: I.rmbg, prompt, images: [base + '/staged.png'] });
    return Response.json({ task_id: 'image-original' });
  } };
  await assert.rejects(provider.submitImageTask({ model: I.rmbg, images: [await png(128)] }, fixture, options), { code: 'RMBG_IMAGE_SIZE' });
  await assert.rejects(provider.submitImageTask({ model: I.kandinsky, images: [await png(2048)] }, fixture, options), { code: 'KANDINSKY_IMAGE_SIZE' });
  assert.equal(calls.length, 0);
  assert.equal((await provider.submitImageTask({ model: I.rmbg, images, prompt }, fixture, options)).taskId, 'image-original');
  assert.deepEqual(calls, [[base + '/v1/files/upload', 'POST'], [base + '/v1/image/generations', 'POST']]);
});

test('all Vivix and PixVerse wire contracts serialize numeric UI seconds as strings', () => {
  for (const model of V.vivix) {
    const d = query => buildVideo({ model, prompt, seconds: 5, ...query });
    assert.equal(d({}).payload.seconds, '5');
    assert.equal(d({}).payload.metadata.generation_type, 'text');
    assert.equal(d({ images: ['a', 'b'] }).payload.metadata.generation_type, 'frame');
    const mixed = d({ images: ['a', 'a'], videos: ['clip'], audios: ['sound'], generation_type: 'reference', peMode: 'enhanced', seed: 0 });
    assert.deepEqual(mixed.images, ['a', 'a']);
    assert.deepEqual(mixed.payload.metadata, { resolution: '720p', generation_type: 'reference', peMode: 'enhanced', seed: 0 });
    assert.throws(() => d({ seconds: 4 }), { status: 400 });
    assert.throws(() => d({ images: ['a'], videos: ['clip'], generation_type: 'frame' }), { status: 400 });
  }
  for (const model of V.pixverse) {
    const images = model.endsWith('-i2v') ? ['frame'] : [];
    const built = buildVideo({ model, prompt, seconds: 1, images, resolution: '360p', ratio: '2:3', generate_audio: false });
    assert.equal(built.payload.seconds, '1');
    assert.equal(built.payload.metadata.ratio, images.length ? undefined : '2:3');
    assert.equal(built.payload.metadata.generate_audio, false);
    assert.throws(() => buildVideo({ model, prompt, images: images.length ? [] : ['frame'] }), { status: 400 });
  }
  assert.deepEqual(buildVideo({ model: V.flash, videos: ['clip'] }).payload, { model: V.flash, metadata: {} });
  assert.throws(() => buildVideo({ model: V.flash, videos: ['clip'], images: ['frame'] }), { status: 400 });
});

test('video recovery uses an allowlisted GET and rejects changed model identity', async () => {
  for (const model of videoModels) {
    const desc = normalizeRunRecoveryDescriptor({ kind: 'media-dec06', model, taskId: 'original/task' });
    const request = recoveryRequest(base, desc);
    assert.equal(request.options.method, 'GET');
    assert.equal(request.url, base + '/api/proxy/video/media-dec06/status/original%2Ftask?model=' + model);
    const options = { model, baseUrl: base, fetchImpl: async (url, init) => {
      assert.equal(init.method || 'GET', 'GET');
      assert.equal(url, base + '/v1/video/generations/original%2Ftask');
      return Response.json({ data: { model, status: 'SUCCESS', result_url: base + '/result.mp4' } });
    } };
    assert.equal((await provider.queryDec06VideoTask(desc.taskId, fixture, options)).status, 'succeeded');
    await assert.rejects(provider.queryDec06VideoTask(desc.taskId, fixture, { ...options, fetchImpl: async () =>
      Response.json({ data: { model: 'unrelated-model', status: 'SUCCESS' } }) }), { code: 'DEC06_VIDEO_MODEL_MISMATCH' });
  }
  assert.equal(normalizeRunRecoveryDescriptor({ kind: 'media-dec06', model: 'unknown', taskId: 'original' }), null);
});

test('MAI multipart forwards verbose flags and bounds returned text, speakers and word timings', async () => {
  const result = await provider.transcribeAudio({
    model: transcribe, audioUrl: wave, responseFormat: 'verbose_json', language: 'en',
    timestampGranularities: ['segment', 'word', 'word'], diarize: true,
  }, fixture, { baseUrl: base, fetchImpl: async (url, init) => {
    assert.equal(url, base + '/v1/audio/transcriptions');
    assert.equal(init.method, 'POST');
    assert.equal(init.body.get('model'), transcribe);
    assert.equal(init.body.get('language'), 'en');
    assert.equal(init.body.get('diarize'), 'true');
    assert.deepEqual(init.body.getAll('timestamp_granularities[]'), ['segment', 'word']);
    assert.equal(init.body.get('file').type, 'audio/wav');
    return Response.json({ text: 'Blue cup.', language: 'en', duration: 1, segments: [
      { start: 0, end: 1, text: 'Blue cup.', speaker: 1, words: [{ start: 0, end: .4, word: 'Blue' }, { start: 1, end: 0, word: 'no' }] },
    ] });
  } });
  assert.equal(result.text, 'Blue cup.');
  assert.deepEqual(result.segments, [{ start: 0, end: 1, text: 'Blue cup.', speaker: '1' }]);
  assert.deepEqual(result.words, [{ start: 0, end: .4, word: 'Blue', speaker: '1' }]);
  await assert.rejects(provider.transcribeAudio({
    model: transcribe, audioUrl: wave, responseFormat: 'json', diarize: true,
  }, fixture, { fetchImpl: () => assert.fail('must not submit invalid parameters') }), { status: 400 });
});

test('authoritative runtime identifiers map every media model to the budget-house credential', () => {
  const image = (model, apiModel = model) => ({ type: 'image', id: 'n', data: { model, apiModel } });
  for (const model of [I.rmbg, I.kandinsky, I.recraft, I.flux]) {
    assert.deepEqual(providerDeclarationForNode(image(model === I.flux ? 'flux-3-image' : model, model)), { provider: 'seedance-nz', model });
  }
  for (const model of videoModels) {
    // The video transport is shared; app models are launched by nzComfyApp, not Video.
    const type = require('../backend/src/providers/nzComfyApps').video.includes(model) ? 'nzComfyApp' : 'video';
    assert.deepEqual(providerDeclarationForNode({ type, id: 'n', data: { model } }), { provider: 'seedance-nz', model });
  }
  assert.deepEqual(providerDeclarationForNode({ type: 'audio', id: 'n', data: { audioProviderMode: 'mai-transcribe' } }), { provider: 'seedance-nz', model: transcribe });
});
