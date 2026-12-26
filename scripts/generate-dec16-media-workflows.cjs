'use strict';
const fs = require('node:fs');
const path = require('node:path');
const spec = require('../backend/src/shared/dec16MediaContract.json');
const { ideogram, pixverse, kling, segment, sunoVersion } = spec;
const video = (mainId, model) => ({ mainId, model, videoBuiltinSource: 'seedance-nz' });
const idea = { model: ideogram.model, apiModel: ideogram.model, imageBuiltinSource: 'seedance-nz', dec06AspectRatio: '3:4', dec06Resolution: '1k' };
const pv = { ...video('pixverse', pixverse.model), duration: 3, resolution: '480p', ratio: 'auto' };
const kl = { duration: 4, resolution: '480p', ratio: '16:9' };
const cases = [
  ['suno-v6.1', 'audio', [], { audioProviderMode: 'suno', sunoPlatform: 'seedance-nz', apiModel: 'suno-generation',
    sunoNzOperation: 'suno-generation', sunoNzVersion: sunoVersion, sunoCustom: false, sunoInstrumental: true,
    prompt: 'A short solo kalimba melody, gentle and playful, no vocals' }],
  [ideogram.model, 'image', [], { ...idea, prompt: 'A blue ceramic teapot beside a red cube on a white studio table' }],
  [ideogram.model + '-edit', 'image', ['image'], { ...idea, prompt: 'Keep the composition, but turn the background light blue' }],
  [pixverse.model, 'video', [], { ...pv, pixverseV7Mode: 'text', prompt: 'A camera pans across a quiet lake at sunrise' }],
  [pixverse.model + '-frame', 'video', ['image'], { ...pv, pixverseV7Mode: 'frame' }],
  [pixverse.model + '-reference', 'video', ['image'], { ...pv, pixverseV7Mode: 'reference',
    prompt: '@image1 as an abstract design; camera slowly pans across the scene' }],
  [kling.text, 'video', [], { ...video('kling-v3.0', kling.text), ...kl, ratio: '16:9',
    prompt: 'A red ball slowly rolls across a plain white studio floor' }],
  [kling.image, 'video', ['image'], { ...video('kling-v3.0', kling.image), ...kl, kling45Mode: 'frame', prompt: 'Slowly push in towards the subject' }],
  [kling.draft, 'video', [], { ...video('kling-v3.0', kling.draft), kling45DraftId: '' }],
  [segment.model, 'video', ['video'], video(segment.family, segment.model)],
];
function makeFragment([title, type, media, data]) {
  const nodes = [
    ...media.map((kind, index) => ({ id: 'source-' + index, type: 'upload', position: { x: 0, y: 60 + index * 230 },
      data: { label: title === kling.image ? '首帧图（可再连接一张尾帧）' : kind === 'image' ? '选填参考图' : '导入源视频（≤120 秒）', uploadType: kind, lockedUploadType: kind } })),
    { id: 'generation', type, position: { x: 410, y: 60 }, data: { label: title, providerSource: 'zhenzhen', reuseResult: false, ...data } },
    ...Array.from({ length: type === 'audio' ? 2 : 1 }, (_, i) => ({
      id: i ? 'result-2' : 'result', type: 'output', position: { x: 900, y: 60 + i * 240 },
      data: { label: type === 'audio' ? '音轨 ' + (i + 1) : '输出素材', outputType: type },
    })),
  ];
  const edges = media.map((_, index) => ({ id: 'media-' + index, source: 'source-' + index, target: 'generation' }));
  if (type === 'audio') {
    edges.push({ id: 'output', source: 'generation', sourceHandle: 'audio-0', target: 'result' },
      { id: 'output-2', source: 'generation', sourceHandle: 'audio-1', target: 'result-2' });
  } else edges.push({ id: 'output', source: 'generation', target: 'result' });
  return { schema: 't8-workflow-fragment', version: 1, title, nodes, edges, nodeCount: nodes.length,
    edgeCount: edges.length, nodeTypes: nodes.map(n => n.type) };
}
if (require.main === module) for (const item of cases) {
  const fragment = makeFragment(item);
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'workflows', fragment.title + '.json'), JSON.stringify(fragment, null, 2) + '\n');
}
module.exports = { cases, makeFragment };
