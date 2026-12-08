'use strict';
const fs = require('node:fs');
const path = require('node:path');
const spec = require('../backend/src/shared/happyWanContract.json');

const referenceSlots = {
  first: ['image', '首帧 / First frame'],
  last: ['image', '尾帧 / Last frame'],
  image: ['image', '参考图 / Reference image'],
  video: ['video', '参考视频 / Reference video'],
  audio: ['audio', '参考音频 / Reference audio'],
};
function workflow(model, operation) {
  const mode = model.slice(-3);
  const slots = mode === 't2v' ? [] : mode === 'i2v' ? ['first', 'last'] : operation === 'reference' ? ['image', 'video', 'audio'] : ['video'];
  const title = operation && operation !== 'reference' ? model + '-' + operation : model;
  const prompt = mode === 'i2v' ? 'Transition smoothly from the first frame to the last frame.'
    : operation === 'edit' ? 'Keep the motion but give the video a soft blue color palette.'
      : operation === 'extend' ? 'Continue the scene with consistent motion and lighting.'
        : 'A yellow paper square drifts slowly across a blue background.';
  const nodes = slots.map((id, index) => {
    const [kind, label] = referenceSlots[id];
    return { id, type: 'upload', position: { x: 0, y: index * 285 }, data: { uploadType: kind, lockedUploadType: kind, label } };
  });
  const edges = slots.map(id => ({ id: id + '-generate', source: id, target: 'generate' }));
  nodes.push({ id: 'generate', type: 'video', position: { x: 430, y: 30 },
    data: { providerSource: 'zhenzhen', videoBuiltinSource: 'seedance-nz', mainId: spec.family,
      model, reuseResult: false, prompt, ...(operation ? { happyWanOperation: operation } : {}),
      happyWanGenerateAudio: operation === 'reference', ratio: 'adaptive', duration: operation === 'edit' ? -1 : 5, resolution: '720p' } });
  nodes.push({ id: 'result', type: 'output', position: { x: 920, y: 30 }, data: { label: '结果 / Result' } });
  edges.push({ id: 'generate-result', source: 'generate', target: 'result' });
  return { schema: 't8-workflow-fragment', version: 1, title, nodes, edges,
    nodeCount: nodes.length, edgeCount: edges.length, nodeTypes: [...new Set(nodes.map(n => n.type))],
    savedAt: '2026-12-09T00:00:00+08:00' };
}
function generatedWorkflows() {
  return spec.models.flatMap(model => model.endsWith('-r2v')
    ? (model.includes('-prime-') ? ['reference','edit','extend'] : ['reference','edit']).map(operation => workflow(model, operation))
    : [workflow(model)]);
}
if (require.main === module) {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '../docs/workflows'));
  const workflows = generatedWorkflows();
  fs.mkdirSync(dir, { recursive: true });
  for (const source of workflows) {
    const target = path.join(dir, source.title + '.json');
    const expected = JSON.stringify(source, null, 2) + '\n';
    if (!fs.existsSync(target)) fs.writeFileSync(target, expected, { flag: 'wx' });
    const actual = fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');
    if (actual !== expected) throw new Error('Workflow differs: ' + target);
  }
  console.log('Saved and reopened ' + workflows.length + ' workflows: ' + dir);
}
module.exports = { generatedWorkflows };
