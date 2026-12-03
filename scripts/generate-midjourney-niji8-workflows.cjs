'use strict';
const fs = require('node:fs');
const path = require('node:path');
const contract = require('../backend/src/shared/midjourneyNzVersionContract.json');
const prompt = 'A tiny orange fox holding a white paper lantern on a bridge, soft spring colors, anime storyboard, no text';
const cases = [
  { id: 'midjourney-niji8-default', title: 'Midjourney · Niji 8 默认 / Default', versionData: { mjNzNiji: true } },
  { id: 'midjourney-niji8-explicit', title: 'Midjourney · Niji 8 指定版本 / Explicit', versionData: { mjNzVersion: contract.nijiDefault } },
];
function workflow({title,versionData}) {
  return {
    schema: 't8-workflow-fragment', version: 1, title,
    nodes: [
      { id: 'generation', type: 'image', position: { x: 420, y: 60 }, data: {
        label: title, providerSource: 'zhenzhen', imageBuiltinSource: 'seedance-nz', providerId: '', providerModel: '',
        model: 'midjourney', apiModel: 'midjourney', mjNzOperation: 'midjourney-imagine', mjNzSpeed: 'fast',
        mjNzAdvancedOpen: true, ...versionData, prompt, referenceImages: [], reuseResult: false, imageOnlyOutput: true,
      } },
      { id: 'output', type: 'output', position: { x: 920, y: 60 }, data: { label: '结果 / Result' } },
    ],
    edges: [{ id: 'output-edge', source: 'generation', target: 'output' }],
    nodeCount: 2, edgeCount: 1, nodeTypes: ['image', 'output'], savedAt: '2026-12-03T00:00:00+08:00',
  };
}
if (require.main===module) {
  for (const item of cases) fs.writeFileSync(path.join(__dirname,'../docs/workflows',item.id+'.json'),JSON.stringify(workflow(item),null,2)+'\n');
  console.log('Saved two credential-free Midjourney Niji 8 workflow fragments');
}
module.exports = { cases, workflow };
