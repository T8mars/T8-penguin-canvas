import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isConnectionValid, getNodePortKinds } from '../src/config/portTypes.ts';
import { workflowManifestToFragment } from '../src/utils/workflowResource.ts';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery.ts';
import { buildMossPortraitRequest } from '../src/utils/mossImage.ts';
import { buildDec06ImageRequest, buildDec06VideoRequest } from '../src/utils/dec06Media.ts';
import { sd26Profile, sd26Models, DEC19 } from '../src/utils/dec19Media.ts';
import { IMAGE_MODELS, videoModelsForSource } from '../src/providers/models.ts';

const require = createRequire(import.meta.url);
const { cases, fragment } = require('../scripts/generate-portrait-wonder-lowprice-workflows.cjs');
const authority = require('../backend/src/collaboration/runIntentAuthority');
const catalog = require('../backend/src/shared/creativeModelCatalog.json');
const { sd } = DEC19;
const wonder = 'comfyui-wonder-3.5', portrait = 'comfyui-moss-portrait';

test('four workflow imports preserve media connections, provider identity and task recovery', () => {
  assert.equal(cases.length, 4);
  for (const row of cases) {
    const raw = readFileSync(new URL('../docs/workflows/' + row[0] + '.json', import.meta.url), 'utf8');
    assert.doesNotMatch(raw, /api.?key|bindingToken|requestId|taskId|https?:\/\//i);
    assert.deepEqual(JSON.parse(raw), fragment(row));
    const parsed = workflowManifestToFragment(JSON.parse(raw))!;
    const nodes = new Map(parsed.nodes.map(node => [node.id,node]));
    const generation = nodes.get('generation')!;
    const model = row[2].apiModel || row[2].model;
    assert.deepEqual(authority.providerDeclarationForNode(generation, parsed), {provider:'seedance-nz',model});
    const expected = model === portrait ? ['text'] : model === wonder ? ['image'] : ['text','image','video','audio'];
    assert.deepEqual(getNodePortKinds(generation as never,'input'),expected);
    assert.equal(inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'task_fixture'})?.kind,
      row[1] === 'video' ? 'media-dec06' : 'seedream-nz');
    const prior: typeof parsed.edges = [];
    assert.equal(parsed.edges.length, row[3].length + 1);
    for (const edge of parsed.edges) {
      assert.ok(isConnectionValid(nodes.get(edge.source) as never,nodes.get(edge.target) as never,edge,prior),row[0]);
      prior.push(edge);
    }
  }
});

test('budget-only placement; previous SD2.6 node, Moss and default choices unchanged', () => {
  const moss = IMAGE_MODELS.find(m => m.id === 'moss-image')!;
  assert.equal(moss.apiModel,'moss-image');
  assert.equal(moss.defaultAspectRatio,'9:16');
  assert.equal(moss.apiModelOptions[2]?.value,portrait);
  assert.equal(moss.apiModelOptions[3]?.value,'comfyui-moss-krea2');
  assert.equal(IMAGE_MODELS.find(m => m.id === wonder)?.tabLabel, '顶级图像放大');
  assert.equal(sd26Models.length,12);
  assert.ok(!sd26Models.includes(sd.lowprice));
  const family = videoModelsForSource('seedance-nz').find(m => m.id === sd.family)!;
  assert.deepEqual(family.apiModelOptions.map(o => o.value), [...sd26Models, sd.lowprice, sd.flashLowprice]);
  assert.ok(!videoModelsForSource('zhenzhen').some(m => m.apiModelOptions.some(o => o.value === sd.lowprice)));
  const spec = sd26Profile(sd.lowprice)!;
  assert.deepEqual(spec.resolutions,['720p','1080p']);
  assert.equal(spec.ratios.length,6);
  assert.ok(!spec.ratios.includes('adaptive'));
  assert.deepEqual(spec.tasks,[]);
  const params = catalog.video.find((m:any) => m.model === sd.lowprice).parameters;
  assert.equal(params.audioField, undefined);
  assert.equal(params.exactReferenceImages,undefined);
  assert.deepEqual(params.modes,['text','reference']);
});

test('UI builders do not leak stale settings after model switches', () => {
  assert.deepEqual(buildMossPortraitRequest(' studio ',[]), {model:portrait,prompt:'studio',ratio:'3:4'});
  assert.throws(() => buildMossPortraitRequest('studio',['input']));
  assert.throws(() => buildMossPortraitRequest('x'.repeat(4001),[]));
  assert.deepEqual(buildDec06ImageRequest(wonder,'ignored',['source'],{dec06Resolution:'4k',dec06AspectRatio:'1:1'}),
    {model:wonder,images:['source'],resolution:'4k'});
  const media = {images:[],videos:[],audios:[]};
  assert.deepEqual(buildDec06VideoRequest(sd.lowprice,'move',4,'16:9','720p',
    {sd26Task:'edit',seed:4,returnLastFrame:true,generateAudio:true},media),
    {model:sd.lowprice,prompt:'move',seconds:4,ratio:'16:9',resolution:'720p',...media});
});
