'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const sharp = require('sharp');
const { buildImage, buildVideo, current: { ideogram, pixverse, kling, segment, sunoVersion } } = require('../backend/src/providers/dec06Media');
const { buildDec06VideoPayload, queryDec06VideoTask, queryImageTask, buildSunoMusicPayload } = require('../backend/src/providers/seedanceNz');

test('Suno generation explicitly accepts v6.1 without changing other action defaults', async () => {
  const input = { operation: 'suno-generation', version: sunoVersion, custom: false, prompt: 'Solo piano', instrumental: true };
  const built = await buildSunoMusicPayload(input, 'fixture');
  assert.deepEqual(built.payload, { model: 'suno', version: 'v6.1', custom: false, prompt: 'Solo piano', instrumental: true });
  await assert.rejects(buildSunoMusicPayload({ ...input, version: 'v6.9' }, 'fixture'), /version/);
});

test('Ideogram default metadata and 1–6 edit references use the existing image transport', async () => {
  const model = ideogram.model;
  assert.deepEqual(buildImage({ model, prompt: 'Teapot' }).payload, { model, prompt: 'Teapot', metadata: { ratio: '3:4', resolution: '1k' } });
  const built = buildImage({ model, prompt: 'Edit', images: Array.from({ length: 6 }, (_, i) => String(i)), aspect_ratio: '21:9', resolution: '4k' });
  assert.equal(built.taskType, 'i2i');
  assert.deepEqual(built.payload.metadata, { ratio: '21:9', resolution: '4k' });
  for (const opts of [{ prompt: '' }, { images: Array(7).fill('a') }, { n: 2 }, { aspect_ratio: '2:1' }, { resolution: '8k' }]) {
    assert.throws(() => buildImage({ model, prompt: 'x', ...opts }), { status: 400 });
  }
  const imageUrl = 'https://fixture.example/image.png';
  const result = await queryImageTask('task_fixture', 'fixture', { model,
    fetchImpl: async () => Response.json({ data: { model, status: 'SUCCESS', content: { image_urls: [imageUrl] } } }) });
  assert.deepEqual(result.imageUrls, [imageUrl]);
});

test('PixVerse V7 infers modes, allows one-image reference, and omits ratio/prompt for frame as needed', () => {
  const pv = (r) => buildVideo({ model: pixverse.model, ...r });
  assert.deepEqual(pv({ prompt: 'test' }).payload.metadata,
    { generation_type: 'text', resolution: '720p', ratio: '16:9', generate_audio: false, nsfw_check: false });
  const frame = pv({ images: ['image'], ratio: '9:16', seconds: 60, resolution: '2k' });
  assert.equal(frame.taskType, 'i2v');
  assert.equal(frame.payload.seconds, '60');
  assert.equal(frame.payload.prompt, undefined);
  assert.equal(frame.payload.metadata.ratio, undefined);
  const ref = pv({ images: ['image'], generation_type: 'reference', prompt: '@image1 scene', generate_audio: true, nsfw_check: true });
  assert.deepEqual(ref.payload.metadata,
    { generation_type: 'reference', resolution: '720p', ratio: 'auto', generate_audio: true, nsfw_check: true });
  for (const opts of [{ audios: ['a'] }, { images: ['a'], generation_type: 'text' }, { images: ['a', 'b'], generation_type: 'frame' },
    { images: Array(31).fill('a') }, { videos: Array(6).fill('a') }, { images: ['a'], audios: Array(6).fill('a') },
    { seconds: 2 }, { seconds: 61 }, { seconds: 4.5 }, { prompt: 'x'.repeat(5001) }]) {
    assert.throws(() => pv({ prompt: 'scene', ...opts }), { status: 400 });
  }
});

test('Kling 4.5 isolates draft requests and sends real ordered JPG/PNG inputs for image-to-video', async () => {
  const model = kling.draft;
  assert.deepEqual(buildVideo({ model, draft_task_id: 'task_fixture' }).payload, { model, metadata: { draft_task_id: 'task_fixture' } });
  for (const opts of [{ prompt: 'x' }, { images: ['a'] }, { seconds: 3 }, { draft_task_id: 'https://example.com' }]) {
    assert.throws(() => buildVideo({ model, draft_task_id: 'task_fixture', ...opts }), { status: 400 });
  }
  assert.throws(() => buildVideo({ model: kling.image, images: ['a'], frame_role: 'last_frame' }), { status: 400 });
  assert.throws(() => buildVideo({ model: kling.text, prompt: '中'.repeat(22001) }), { status: 400 });
  assert.equal(buildVideo({ model: kling.text, prompt: 'shot', seconds: 45, ratio: '21:9' }).payload.metadata.ratio, '21:9');
  const makeImage = async (width, background) => 'data:image/png;base64,' + (await sharp({ create: {
    width, height: 300, channels: 3, background,
  } }).png().toBuffer()).toString('base64');
  const images = [await makeImage(384, 'red'), await makeImage(384, 'blue')];
  const uploads = [];
  const options = { baseUrl: 'https://fixture.example', uploadIntervalMs: 0, uploadCacheTtlMs: 0,
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://fixture.example/v1/files/upload');
      uploads.push(init.body.get('file').type);
      return Response.json({ url: 'https://fixture.example/' + uploads.length + '.png' });
    } };
  const result = await buildDec06VideoPayload({ model: kling.image, images, prompt: "Motion", seconds: 4, resolution: '480p' }, 'kling-fixture', options);
  assert.deepEqual(uploads, ['image/png', 'image/png']);
  assert.deepEqual(result.payload, { model: kling.image, prompt: 'Motion', seconds: '4', metadata: { resolution: '480p', generation_type: 'frame' },
    images: ['https://fixture.example/1.png', 'https://fixture.example/2.png'] });
  await assert.rejects(buildDec06VideoPayload({ model: kling.image, prompt: "Motion", images: [images[0], await makeImage(299, 'black')] }, 'kling-fixture', options),
    { code: 'VIDEO_REFERENCE_IMAGE_LIMIT' });
  assert.equal(uploads.length, 2);
});

test('segmentation validates duration before any upload and keeps the complete ordered provider result', async () => {
  const model = segment.model;
  const clip = 'data:video/mp4;base64,' + Buffer.from('0000ftyp00000000000000000').toString('base64');
  let uploads = 0;
  const baseUrl = 'https://fixture.example';
  const options = { baseUrl, uploadIntervalMs: 0, uploadCacheTtlMs: 0, fetchImpl: async () => {
    uploads++;
    return Response.json({ url: baseUrl + '/source.mp4' });
  } };
  for (const extra of [{ videos: [] }, { videos: [clip, clip] }, { prompt: 'x' }]) {
    assert.throws(() => buildVideo({ model, videos: [clip], ...extra }), { status: 400 });
  }
  await assert.rejects(buildDec06VideoPayload({ model, videos: [clip] }, 'seg-fixture', { ...options,
    fashVsrProbe: () => ({ width: 384, height: 384, duration: 120.01 }) }), { code: 'SEGMENT_VIDEO_DURATION' });
  assert.equal(uploads, 0);
  const result = await buildDec06VideoPayload({ model, videos: [clip] }, 'seg-fixture', { ...options,
    fashVsrProbe: () => ({ width: 384, height: 384, duration: 120 }) });
  assert.deepEqual(result.payload, { model, metadata: { video_url: [baseUrl + '/source.mp4'] } });
  const clips = ['/first', '/second', '/third'].map(x => baseUrl + x);
  const query = await queryDec06VideoTask('task_fixture', 'fixture', { baseUrl, model,
    fetchImpl: async () => Response.json({ status: 'SUCCESS', model, result_url: clips[0], data: { content: { video_urls: clips } } }) });
  assert.equal(query.status, 'succeeded');
  assert.deepEqual(query.videoUrls, clips);
  const incomplete = await queryDec06VideoTask('task_fixture', 'fixture', { baseUrl, model,
    fetchImpl: async () => Response.json({ status: 'SUCCESS', model, result_url: clips[0], data: { content: { video_urls: [clips[0], null] } } }) });
  assert.equal(incomplete.videoUrl, null);
  assert.deepEqual(incomplete.videoUrls, []);
  const draft = await queryDec06VideoTask('task_fixture', 'fixture', { baseUrl, model: kling.text,
    fetchImpl: async () => Response.json({ status: 'SUCCESS', model: kling.text, result_url: clips[0], metadata: { draft_task_id: 'task_fixture' } }) });
  assert.equal(draft.draftTaskId, 'task_fixture');
});
