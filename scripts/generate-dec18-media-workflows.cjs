'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { makeFragment } = require('./generate-dec16-media-workflows.cjs');
const { muse, erase, suno } = require('../backend/src/shared/dec18MediaContract.json');
const oldMuse = require('../backend/src/shared/previewMuseFluxContract.json').muse;
const oldErase = require('../backend/src/shared/dec06MediaContract.json').video.ltxSubtitle;
const video = (mainId, model) => ({ mainId, model, videoBuiltinSource: 'seedance-nz' });
const sunoData = op => ({ audioProviderMode: 'suno', sunoPlatform: 'seedance-nz', sunoNzOperation: op, apiModel: op });
const cases = [
  ['suno-v6.1-wild', 'audio', [], { ...sunoData('suno-generation'), sunoNzVersion: 'v6.1-wild',
    sunoCustom: false, sunoInstrumental: true, prompt: 'A short solo kalimba melody, no vocals' }],
  [suno.download, 'audio', [], { ...sunoData(suno.download), sunoTaskRef: '', sunoAudioIndex: 1, sunoDownloadFormats: suno.formats }],
  [muse.image, 'image', ['image'], { model: oldMuse.imageModel, apiModel: muse.image, imageBuiltinSource: 'seedance-nz',
    aspectRatio: 'auto', sizeLevel: '1K', prompt: 'Keep the subject and replace the background with a white studio.' }],
  [muse.video, 'video', ['image'], { ...video(oldMuse.videoModel, muse.video), muse2Mode: 'reference',
    duration: 4, resolution: '720p', ratio: 'auto', prompt: 'The abstract subject slowly slides to the right.' }],
  [erase.model, 'video', ['video'], { ...video(oldErase.family, erase.model), volcEraseMode: 'standard' }],
  [erase.model + '-high-precision', 'video', ['video'], { ...video(oldErase.family, erase.model),
    volcEraseMode: 'high_precision', volcEraseType: 'subtitle', volcEraseEncode: 'size' }],
];
function fragment(item) {
  const f = makeFragment(item);
  if (item[0] === suno.download) {
    f.nodes = f.nodes.filter(node => node.type !== 'output');
    f.edges = [];
  }
  for (const n of f.nodes) {
    if (n.type === 'upload') n.data.label = n.data.uploadType === 'video' ? 'Source video (MP4/MOV)' : 'Reference image';
  }
  Object.assign(f, { nodeCount: f.nodes.length, edgeCount: f.edges.length, nodeTypes: f.nodes.map(n => n.type) });
  return f;
}
if (require.main === module) {
  for (const item of cases) fs.writeFileSync(path.join(__dirname, '..', 'docs', 'workflows', item[0] + '.json'), JSON.stringify(fragment(item), null, 2) + '\n');
}
module.exports = { cases, fragment };
