'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fragment } = require('./generate-dec19-media-workflows.cjs');
const moss = require('../backend/src/shared/mossImageContract.json');
const { image: { wonder } } = require('../backend/src/shared/dec06MediaContract.json');
const { sd } = require('../backend/src/shared/dec19MediaContract.json');

const image = { providerSource: 'zhenzhen', imageBuiltinSource: 'seedance-nz', imageOnlyOutput: true };
const video = { providerSource: 'zhenzhen', videoBuiltinSource: 'seedance-nz',
  mainId: sd.family, model: sd.lowprice, duration: 4, resolution: '720p', ratio: '16:9' };
const cases = [
  [moss.portrait.model, 'image', {
    ...image, model: moss.model, apiModel: moss.portrait.model, aspectRatio: moss.portrait.defaultRatio, sizeLevel: '',
    prompt: 'Studio portrait of an adult ceramic artist in a blue linen jacket, soft side light, neutral background, natural smile.',
  }, [], 'image'],
  [wonder, 'image', { ...image, model: wonder, apiModel: wonder, dec06Resolution: '2k' }, ['image'], 'image'],
  [sd.lowprice + '-text', 'video', {
    ...video, prompt: 'A lighthouse at sunset. A gentle breeze moves the grass. Static wide shot.',
  }, [], 'video'],
  [sd.lowprice + '-reference', 'video', {
    ...video, prompt: 'Use @Image1 as visual reference. Slow camera push in, gentle afternoon light.',
  }, ['image'], 'video'],
];
if (require.main === module) {
  for (const item of cases) {
    const file = path.join(__dirname, '..', 'docs', 'workflows', item[0] + '.json');
    fs.writeFileSync(file, JSON.stringify(fragment(item), null, 2) + '\n');
  }
}
module.exports = { cases, fragment };
