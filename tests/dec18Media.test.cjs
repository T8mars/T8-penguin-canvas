'use strict';
const test = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs');
const provider = require('../backend/src/providers/seedanceNz');
const pmf = require('../backend/src/providers/previewMuseFlux');
const { buildVideo, dec18, contract } = require('../backend/src/providers/dec06Media');
const { cases, fragment } = require('../scripts/generate-dec18-media-workflows.cjs');
const { muse, erase, suno } = dec18;
test('Suno Wild and multi-format export use distinct documented routes', async () => {
  const music = await provider.buildSunoMusicPayload({ operation: 'suno-generation', version: 'v6.1-wild', prompt: 'Kalimba' }, 'fixture');
  a.equal(music.payload.version, 'v6.1-wild');
  const input = { operation: suno.download, task_id: 'task_fixture', audio_index: 2, formats: ['wav','MP3','mp3','m4a'] };
  const built = await provider.buildSunoMusicPayload(input, 'fixture');
  a.equal(built.action, 'download');
  a.deepEqual(built.payload, { model: 'suno', task_id: 'task_fixture', audio_index: 2, formats: ['wav','mp3','m4a'] });
  for (const formats of [[], ['aac'], undefined]) await a.rejects(provider.buildSunoMusicPayload({ ...input, formats }, 'fixture'), { code:'SUNO_DOWNLOAD_FORMATS' });
  let posted;
  const result = await provider.submitSunoMusicTask(input, 'fixture', { fetchImpl: async (url, init) => {
    posted = [new URL(url).pathname, JSON.parse(init.body)];
    return Response.json({code:200,data:[{status:'submitted',task_id:'task_download_fixture'}]});
  } });
  a.deepEqual(posted, ['/v1/music/generations/download', built.payload]);
  a.deepEqual(result.downloadFormats, built.payload.formats);
  const response = { code: 200, data: { status: 'completed', result: { files: suno.formats.map(format => ({format,url:'https://cdn.example/audio.' + format})) } } };
  const read = await provider.querySunoMusicTask(result.taskId, 'fixture', {fetchImpl: async () => Response.json(response), operation:suno.download});
  a.equal(read.status, 'succeeded');
  a.deepEqual(read.artifacts.map(item => [item.kind, item.format]), suno.formats.map(f => ['audio', f]));
});
test('Muse 2 contracts remain distinct from the old Muse contracts', () => {
  const imgs = Array(10).fill('fixture.png');
  const image = pmf.buildPreviewMuseFluxPayload({model:muse.image,prompt:'Blue cup',images:imgs,size:'21:9',resolution:'4MP'});
  a.deepEqual(image.sources, imgs);
  a.deepEqual(image.payload, {model:muse.image,prompt:'Blue cup',n:1,size:'21:9',resolution:'4MP'});
  a.throws(() => pmf.buildPreviewMuseFluxPayload({model:muse.image,prompt:'x',images:[...imgs,'over.png']}), /10/);
  const video = buildVideo({ model:muse.video,prompt:'Pan right',images:imgs,seconds:4,ratio:'21:9',generation_type:'reference' });
  a.deepEqual(video.images, imgs);
  a.deepEqual(video.payload, {model:muse.video,prompt:'Pan right',duration:4,resolution:'720p',audio:true,size:'21:9',generation_type:'reference'});
  for (const wrong of [{seconds:3},{seconds:31},{audio:false},{resolution:'1080p'},{generation_type:'frame',images:imgs},{generation_type:'reference',images:[]}, {videos:['fixture.mp4']}])
    a.throws(() => buildVideo({model:muse.video,prompt:'x',...wrong}));
  const old = pmf.buildPreviewMuseFluxPayload({model:pmf.contract.muse.videoModel,prompt:'x'});
  a.equal(old.payload.duration, 10);
});
test('Volc & LTX coexist; advanced options are high-precision only', () => {
  const standard = buildVideo({model:erase.model,videos:['source.mp4']});
  a.deepEqual(standard.payload, {model:erase.model,metadata:{mode:'standard'}});
  const precise = buildVideo({model:erase.model,metadata:{video_url:'source.mp4',mode:'high_precision',erase_type:'text',encode_mode:'quality'}});
  a.deepEqual(precise.videos, ['source.mp4']);
  a.deepEqual(precise.payload.metadata, {mode:'high_precision',erase_type:'text',encode_mode:'quality'});
  for (const wrong of [{erase_type:'subtitle'},{encode_mode:'size'},{prompt:'wrong'},{images:['wrong.png']},{videos:[]}])
    a.throws(() => buildVideo({model:erase.model,videos:['source.mp4'],...wrong}));
  a.equal(buildVideo({model:contract.video.ltxSubtitle.model,videos:['source.mp4']}).model, contract.video.ltxSubtitle.model);
});
test('All six committed templates are reproducible and account-free', () => {
  for (const c of cases) {
    const file = require('node:path').join(__dirname,'../docs/workflows',c[0]+'.json');
    const raw=fs.readFileSync(file,'utf8');
    a.deepEqual(JSON.parse(raw),fragment(c));
    a.doesNotMatch(raw, /sk-[A-Za-z0-9]{12,}|task_[a-zA-Z0-9]{12,}|https?:\/\//);
  }
});
