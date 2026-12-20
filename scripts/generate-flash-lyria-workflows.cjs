'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fragment } = require('./generate-dec19-media-workflows.cjs');
const { sd, lyria4 } = require('../backend/src/shared/dec19MediaContract.json');

const video = { providerSource:'zhenzhen', videoBuiltinSource:'seedance-nz', mainId:sd.family,
  model:sd.flashLowprice, duration:4, resolution:'720p', ratio:'16:9' };
const audio = { audioProviderMode:'lyria', lyriaModel:lyria4.model, apiModel:lyria4.model };
const cases = [
  [sd.flashLowprice+'-text','video',{...video,
    prompt:'A windmill turns slowly in a green field at sunrise, static wide shot.'},[],'video'],
  [sd.flashLowprice+'-image','video',{...video,
    prompt:'Use @Image1 as visual reference. A slow smooth dolly forward, warm natural light.'},['image'],'video'],
  [sd.flashLowprice+'-reference','video',{...video,
    prompt:'Use @Image1 for the landscape, @Video1 for camera movement and @Audio1 for rhythm.'},
    ['image','video','audio'],'video'],
  ['zhenzhen-lyria-4-text','audio',{...audio,
    prompt:'Original instrumental jazz trio, warm piano and brushed drums, gentle 90 BPM, no vocals, 45 seconds.'},[],'audio','audio-0'],
  ['zhenzhen-lyria-4-reference','audio',{...audio,
    prompt:'Compose a new instrumental piece inspired by the rhythm of the reference. Soft marimba and bass.'},['audio'],'audio','audio-0'],
];
if (require.main === module) {
  for (const item of cases) {
    const file = path.join(__dirname, '..', 'docs', 'workflows', item[0]+'.json');
    fs.writeFileSync(file, JSON.stringify(fragment(item), null, 2)+'\n');
  }
}
module.exports = { cases, fragment };
