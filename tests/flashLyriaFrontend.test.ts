import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isConnectionValid, getNodePortKinds } from '../src/config/portTypes.ts';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery.ts';
import { buildDec06VideoRequest } from '../src/utils/dec06Media.ts';
import { sd26Profile, sd26Models, DEC19 } from '../src/utils/dec19Media.ts';
import { videoModelsForSource } from '../src/providers/models.ts';

const require = createRequire(import.meta.url);
const { cases, fragment } = require('../scripts/generate-flash-lyria-workflows.cjs');
const authority = require('../backend/src/collaboration/runIntentAuthority');
const catalog = require('../backend/src/shared/creativeModelCatalog.json');
const { sd, lyria4 } = DEC19;

test('five saved workflows import and recover with exact model, source, ports and valid edges', () => {
  assert.equal(cases.length,5);
  for (const row of cases) {
    const raw=readFileSync(new URL('../docs/workflows/'+row[0]+'.json',import.meta.url),'utf8');
    assert.doesNotMatch(raw,/api.?key|bindingToken|requestId|taskId|https?:\/\//i);
    assert.deepEqual(JSON.parse(raw),fragment(row));
    const parsed=workflowManifestToFragment(JSON.parse(raw))!;
    const nodes=new Map(parsed.nodes.map(n=>[n.id,n]));
    const generation=nodes.get('generation')!;
    const audio=row[1]==='audio';
    const model=audio ? lyria4.model : sd.flashLowprice;
    assert.deepEqual(authority.providerDeclarationForNode(generation,parsed),{provider:'seedance-nz',model});
    assert.deepEqual(getNodePortKinds(generation as never,'input'),audio?['text','audio']:['text','image','video','audio']);
    assert.deepEqual(getNodePortKinds(generation as never,'output',audio?'audio-1':'last'),[]);
    const desc=inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'fixture'});
    assert.equal(desc?.kind,audio?'seed-audio':'media-dec06');
    assert.equal(desc?.model,model);
    const prior:typeof parsed.edges=[];
    assert.equal(parsed.edges.length,row[3].length+1);
    for (const edge of parsed.edges) {
      assert.ok(isConnectionValid(nodes.get(edge.source) as never,nodes.get(edge.target) as never,edge,prior),row[0]);
      prior.push(edge);
    }
  }
});

test('Flash LowPrice is video-only at the budget house; single Lyria 4 track alongside Flow Music',()=>{
  assert.equal(sd26Models.length,12);
  assert.ok(!sd26Models.includes(sd.flashLowprice));
  assert.ok(!videoModelsForSource('zhenzhen').some(m=>m.apiModelOptions.some(o=>o.value===sd.flashLowprice)));
  const profile=sd26Profile(sd.flashLowprice)!;
  assert.equal(profile.lowprice,true);
  assert.deepEqual([profile.images,profile.videos,profile.audios],[10,5,5]);
  assert.deepEqual(profile.resolutions,['720p','1080p']);
  assert.equal(profile.ratios.length,6);
  const media={images:['a'],videos:['b'],audios:['c']};
  assert.deepEqual(buildDec06VideoRequest(sd.flashLowprice,'move',4,'16:9','720p',
    {sd26Task:'edit',seed:4,returnLastFrame:true,generateAudio:true},media),
    {model:sd.flashLowprice,prompt:'move',seconds:4,ratio:'16:9',resolution:'720p',...media});
  assert.deepEqual(catalog.video.find((x:any)=>x.model===sd.flashLowprice).parameters.modes,['text','reference']);
  for(const model of [lyria4.model,'flowmusic'])
    assert.ok(catalog.audio.some((x:any)=>x.model===model&&x.provider==='seedance-nz'&&x.family==='lyria'));
});
