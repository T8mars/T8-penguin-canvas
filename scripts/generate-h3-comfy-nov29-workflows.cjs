'use strict';
const fs = require('node:fs');
const path = require('node:path');
const h3 = require('../backend/src/shared/h3TurboContract.json');
const CASES = [
  { model: h3.fisher.model, audio: true, resolution: '736p', ratio: '16:9', prompt: 'The teal toy in <Picture 1> gently waves to the tone in <Audio 1>. Fixed camera, plain cream background.' },
  { model: h3.tdRef.model, resolution: '768p', ratio: '3:2', prompt: 'The teal toy in <Picture 1> waves once. Soft light, a locked-off camera, no text.' },
  { model: h3.jyWuxia.model, resolution: '1440p', ratio: '16:9', wuxia: true, prompt: 'The fantasy mascot in <Picture 1> performs a graceful airborne ribbon dance on an empty courtyard stage, then lands softly.' },
];
function workflow(item) {
  const { model, prompt, ratio, resolution } = item;
  const nodes = [
    { id: 'image', type: 'upload', position: { x: 0, y: 0 }, data: { uploadType: 'image', lockedUploadType: 'image', label: '参考图 / Picture 1' } },
    ...(item.audio ? [{ id: 'audio', type: 'upload', position: { x: 0, y: 340 }, data: { uploadType: 'audio', lockedUploadType: 'audio', label: '参考音频 / Audio 1' } }] : []),
    { id: 'generate', type: 'video', position: { x: 440, y: 0 }, data: {
      label: model, mainId: h3.video.model, model, apiModel: model, providerSource: 'zhenzhen',
      videoBuiltinSource: 'seedance-nz', prompt, ratio, resolution, duration: 3, reuseResult: false,
      ...(item.wuxia ? { h3ComfyWuxia: true } : {}),
    } },
    { id: 'output', type: 'output', position: { x: 970, y: 0 }, data: { label: '视频输出' } },
  ];
  const edges = [
    { id: 'image-generate', source: 'image', target: 'generate' },
    ...(item.audio ? [{ id: 'audio-generate', source: 'audio', target: 'generate' }] : []),
    { id: 'generate-output', source: 'generate', target: 'output' },
  ];
  return { schema: 't8-workflow-fragment', version: 1, title: model, nodes, edges, nodeCount: nodes.length,
    edgeCount: edges.length, nodeTypes: [...new Set(nodes.map(n => n.type))], savedAt: '2026-11-29T00:00:00+08:00' };
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  if (!require('./worktree-role.cjs').inspectCurrentWorktree(root, 'development').ok) throw Error('Development directory required');
  for (const item of CASES) fs.writeFileSync(path.join(root, 'docs/workflows', item.model + '.json'), JSON.stringify(workflow(item), null, 2) + '\n');
  console.log('Saved and reopened ' + CASES.filter(item => JSON.parse(fs.readFileSync(path.join(root, 'docs/workflows', item.model + '.json'))).title === item.model).length + ' workflows');
}
module.exports = { CASES, workflow };
