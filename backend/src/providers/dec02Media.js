'use strict';
const contract = require('../shared/dec02MediaContract.json');
const { isPrivateAddress, normalizeAddress } = require('../utils/safeRemoteMediaFetch');
const net = require('node:net');
const { hunyuan, audio } = contract;
const model3d = [hunyuan.text, hunyuan.image];
const audioModels = [audio.generate, audio.dub, audio.split, ...audio.voiceOver];
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
const list = (value, label) => {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(entry => typeof entry !== 'string' || !entry.trim())) fail(`Invalid ${label}`);
  return value.map(entry => entry.trim());
};
const pick = (value, values, label) => {
  if (!values.includes(value)) fail(`Invalid ${label}`);
  return value;
};
const number = (value, lo, hi, label, integer = false) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < lo || value > hi || (integer && !Number.isInteger(value))) fail(`${label} must be ${lo}–${hi}`);
  return value;
};
const flag = (value, label) => {
  if (typeof value !== 'boolean') fail(`${label} must be boolean`);
  return value;
};
const text = (value, label, max) => {
  if (typeof value !== 'string' || !value.trim() || [...value.trim()].length > max) fail(`${label} must contain 1–${max} characters`);
  return value.trim();
};
function build3d(request) {
  const { model } = request;
  pick(model, model3d, 'Hunyuan 3D model');
  const isImage = model === hunyuan.image;
  const images = list(request.images ?? request.refImages, '3D images');
  if (isImage ? images.length < 1 || images.length > 8 : images.length !== 0) fail('Hunyuan 3D 3.6: provide 1–8 images for image-to-3D; text-to-3D takes no images');
  const type = pick(request.generate_type ?? 'Normal', hunyuan.generateTypes, 'generate_type');
  const payload = { model, generate_type: type, face_count: number(request.face_count ?? hunyuan.defaultFaces, 1000, 2000000, 'face_count', true) };
  if (request.face_strict_mode !== undefined) payload.face_strict_mode = flag(request.face_strict_mode, 'face_strict_mode');
  if (type === 'Normal') {
    for (const key of ['enable_pbr', 'seamless_texture']) if (request[key] !== undefined) payload[key] = flag(request[key], key);
    if (request.texture_resolution !== undefined) payload.texture_resolution = pick(request.texture_resolution, hunyuan.textureResolutions, 'texture_resolution');
    if (request.texture_format !== undefined) payload.texture_format = pick(request.texture_format, hunyuan.textureFormats, 'texture_format');
  }
  if (isImage) {
    if (request.views != null && request.views !== '') {
      if (typeof request.views !== 'string') fail('views must be comma-separated');
      const views = request.views.split(',').map(value => pick(value.trim(), hunyuan.views, 'view'));
      if (views.length !== images.length - 1 || new Set(views).size !== views.length) fail('Select exactly one unique view per secondary image');
      payload.views = views.join(',');
    }
    if (type === 'Normal' && request.bake_lighting !== undefined) payload.bake_lighting = flag(request.bake_lighting, 'bake_lighting');
    if (images.length > 1 && request.ao_strength !== undefined) payload.ao_strength = number(request.ao_strength, 0, 1, 'ao_strength');
  } else {
    payload.prompt = text(request.prompt, 'prompt', 1024);
    if (request.style != null && request.style !== '') payload.style = pick(request.style, hunyuan.styles, 'style');
  }
  return { model, payload, images, taskType: isImage ? 'i3d' : 't3d' };
}
function buildAudio(request) {
  const { model } = request;
  pick(model, audioModels, 'Seed Audio 1.5 model');
  const dub = model === audio.dub, split = model === audio.split, voiceOver = audio.voiceOver.includes(model);
  const images = list(request.images, 'images'), audios = list(request.audioUrls, 'audio references'), videos = list(request.videoUrls, 'video references');
  if (dub ? images.length || audios.length || videos.length !== 1
    : split ? images.length || audios.length !== 1 || videos.length
    : voiceOver ? images.length || audios.length > 6 || videos.length !== 1
    : videos.length || images.length > 1 || audios.length > 6 || images.length && audios.length) {
    fail('Seed Audio 1.5: incompatible media count for selected model');
  }
  const params = request.seedAudio15 ?? {};
  if (typeof params !== 'object' || Array.isArray(params)) fail('Invalid Seed Audio 1.5 settings');
  const metadata = {}, payload = { model, metadata };
  if (dub) {
    metadata.target_language = pick(params.target_language, audio.languages, 'target_language');
    if (params.dialogue_enhancement != null) metadata.dialogue_enhancement = pick(params.dialogue_enhancement, audio.enhancement, 'dialogue_enhancement');
  } else {
    payload.prompt = text(request.prompt, 'prompt', 5000);
    metadata.format = pick(params.format ?? 'wav', split ? ['wav', 'mp3'] : audio.formats, 'format');
    if (!split) {
      if (params.sample_rate !== undefined) metadata.sample_rate = pick(params.sample_rate, audio.sampleRates, 'sample_rate');
      for (const key of ['speech_rate', 'loudness_rate', 'pitch_rate']) {
        if (params[key] !== undefined) metadata[key] = number(params[key], key === 'pitch_rate' ? -12 : -50, key === 'pitch_rate' ? 12 : 100, key, true);
      }
    }
  }
  const subtitle = params.custom_subtitle_url;
  if (dub && subtitle != null && subtitle !== '') {
    let url;
    try { url = new URL(subtitle); } catch { fail('Subtitle must be a public HTTP(S) SRT URL'); }
    const host = normalizeAddress(url.hostname).replace(/\.$/, '').toLowerCase();
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || !/\.srt$/i.test(url.pathname)
      || (net.isIP(host) ? isPrivateAddress(host) : !host.includes('.') || /\.(?:localhost|local|internal|home\.arpa)$/.test(host))) {
      fail('Subtitle must be a public HTTP(S) SRT URL');
    }
    metadata.custom_subtitle_url = url.href;
  }
  return { model, payload, images, audios, videos, endpoint: dub ? 'video' : 'audio' };
}
module.exports = { contract, model3d, audioModels, build3d, buildAudio };
