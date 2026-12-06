'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { image: I, video: V, transcribe } = require('../backend/src/shared/dec06MediaContract.json');
const prompt = 'A small blue ceramic cup on a wooden table in soft morning light.';
const cases = [
  { type: 'image', model: I.rmbg, input: 'image' },
  { type: 'image', model: I.kandinsky, input: 'image', settings: { dec06Resolution: '2k' } },
  { type: 'image', model: I.flux, input: 'image', settings: { model: 'flux-3-image', prompt, dec06Quality: 'low', dec06Format: 'png' } },
  { type: 'image', model: I.recraft, settings: { prompt: 'Flat vector illustration of a lighthouse at dusk', dec06AspectRatio: '16:9' } },
  { type: 'video', model: V.flash, input: 'video', settings: { mainId: 'fashvsr-video-upscale' } },
  ...V.vivix.map((model, index) => ({ type: 'video', model, input: index === 1 ? 'image' : undefined,
    settings: { mainId: 'vivix', prompt, resolution: '720p', duration: 5, ratio: '16:9', vivixMode: index === 1 ? 'frame' : 'text' } })),
  ...V.pixverse.map(model => ({ type: 'video', model, input: model.endsWith('-i2v') ? 'image' : undefined,
    settings: { mainId: 'pixverse', prompt, resolution: '360p', duration: 1, ratio: '16:9', pixverseGenerateAudio: false } })),
  { type: 'audio', model: transcribe, input: 'audio', settings: { audioProviderMode: 'mai-transcribe',
    maiTranscribeFormat: 'verbose_json', maiSegments: true, maiWords: true, maiDiarize: true } },
];

function workflow({ type, model, input, settings }) {
  const nodes = [], edges = [];
  if (input) {
    nodes.push({ id: 'input', type: 'upload', position: { x: 0, y: 60 },
      data: { label: '源素材 / Source media', uploadType: input, lockedUploadType: input } });
    edges.push({ id: 'input-edge', source: 'input', target: 'generation' });
  }
  nodes.push({ id: 'generation', type, position: { x: 420, y: 60 }, data: {
    label: model, reuseResult: false,
    ...(type === 'image' ? { model, apiModel: model, providerSource: 'zhenzhen', imageBuiltinSource: 'seedance-nz', imageOnlyOutput: true }
      : type === 'video' ? { model, providerSource: 'zhenzhen', videoBuiltinSource: 'seedance-nz' } : {}),
    ...settings,
  } });
  nodes.push({ id: 'output', type: 'output', position: { x: 920, y: 60 }, data: { label: '结果 / Result' } });
  edges.push({ id: 'output-edge', source: 'generation', target: 'output', ...(type === 'audio' ? { sourceHandle: 'text' } : {}) });
  return { schema: 't8-workflow-fragment', version: 1, title: model, nodes, edges, nodeCount: nodes.length, edgeCount: edges.length,
    nodeTypes: [...new Set(nodes.map(node => node.type))], savedAt: '2026-12-06T00:00:00+08:00' };
}

if (require.main === module) {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '../docs/workflows'));
  fs.mkdirSync(dir, { recursive: true });
  for (const item of cases) fs.writeFileSync(path.join(dir, item.model + '.json'), JSON.stringify(workflow(item), null, 2) + '\n');
  console.log('Saved and reopened ' + cases.filter(item => JSON.parse(fs.readFileSync(path.join(dir, item.model + '.json'))).title === item.model).length + ' workflows at ' + dir);
}
module.exports = { cases, workflow };
