'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { hunyuan: h, audio: a } = require('../backend/src/shared/dec02MediaContract.json');
const { anima } = require('../backend/src/shared/g26Krea3dContract.json');
const speech = 'Speak clearly: The blue teacup is on the table. Use a warm voice, with a soft bell at the end.';
const cases = [
  { model: h.text, type: 'model-3d', data: { threeDTab: 'hunyuan-3d', prompt: 'A plain ceramic cup with one round handle.', hunyuan36Params: { generate_type: 'Geometry', face_count: 10000 } } },
  { model: h.image, type: 'model-3d', input: 'image', data: { threeDTab: 'hunyuan-3d', hunyuan36Params: { generate_type: 'Geometry', face_count: 10000 } } },
  { model: a.generate, type: 'audio', data: { prompt: speech, seedAudio15Params: { format: 'wav' } } },
  { model: a.dub, type: 'audio', input: 'video', data: { seedAudio15Params: { target_language: 'zh', dialogue_enhancement: 'off' } } },
  { model: a.split, type: 'audio', input: 'audio', data: { prompt: 'Separate the speaking voice and the background sound into distinct tracks.', seedAudio15Params: { format: 'wav' } } },
  ...a.voiceOver.map(model => ({ model, type: 'audio', input: 'video', data: { prompt: 'Hello! The blue cup is on the table. Please put it by the window. Thank you.', seedAudio15Params: { format: 'wav' } } })),
  { model: anima.baseModel, type: 'image', data: { model: anima.tab, apiModel: anima.baseModel, providerSource: 'zhenzhen',
    imageBuiltinSource: 'seedance-nz', providerId: '', providerModel: '', referenceImages: [], imageOnlyOutput: true, sizeLevel: '',
    aspectRatio: '', animaRatio: '3:2', prompt: 'A small origami penguin carrying a blue ceramic cup, anime illustration.' } },
];
function workflow({ model, type, input, data }) {
  const label = model;
  const nodes = [], edges = [];
  if (input) {
    nodes.push({ id: 'input', type: 'upload', position: { x: 0, y: 60 }, data: {
      label: input === 'image' ? '正视图 / Front view' : input === 'video' ? '源视频 / Source video' : '混合音频 / Mixed audio',
      uploadType: input, lockedUploadType: input,
    } });
    edges.push({ id: 'input-edge', source: 'input', target: 'generation' });
  }
  nodes.push({ id: 'generation', type, position: { x: 420, y: 60 }, data: {
    label, reuseResult: false,
    ...(type === 'audio' ? { audioProviderMode: 'seed-audio', seedAudioModel: model } : { model }),
    ...data,
  } });
  const resultType = type === 'model-3d' ? 'model-3d-preview' : 'output';
  nodes.push({ id: 'output', type: resultType, position: { x: 920, y: 60 }, data: {
    label: model === a.dub ? '翻配视频 / Dubbed video' : model === a.split ? '全部分轨 / All stems' : '结果 / Result',
  } });
  edges.push({ id: 'output-edge', source: 'generation', target: 'output',
    ...(type === 'audio' ? { sourceHandle: model === a.dub ? 'video' : 'audio-0' } : {}),
  });
  if (model === a.dub) {
    nodes.push({ id: 'audio-output', type: 'output', position: { x: 920, y: 450 }, data: { label: '翻配音轨 / Dubbed tracks' } });
    edges.push({ id: 'audio-edge', source: 'generation', target: 'audio-output', sourceHandle: 'audio-0' });
  }
  return { schema: 't8-workflow-fragment', version: 1, title: label, nodes, edges, nodeCount: nodes.length,
    edgeCount: edges.length, nodeTypes: [...new Set(nodes.map(node => node.type))], savedAt: '2026-12-02T00:00:00+08:00' };
}
if (require.main === module) {
  for (const item of cases) fs.writeFileSync(path.join(__dirname, '../docs/workflows', item.model.toLowerCase() + '.json'), JSON.stringify(workflow(item), null, 2) + '\n');
  console.log(`Saved ${cases.length} credential-free workflow fragments.`);
}
module.exports = { cases, workflow };
