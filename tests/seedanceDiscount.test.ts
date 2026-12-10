import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import spec from '../backend/src/shared/seedanceDiscountContract.json';
import { SEEDANCE_DISCOUNT } from '../src/utils/seedanceDiscount';
import { SEEDANCE_NZ_MODEL_OPTIONS, SEEDANCE25_MODEL_OPTIONS } from '../src/config/seedance';
import { BANANA3_BUDGET, BANANA3_BUDGET_OPTIONS, videoModelsForSource } from '../src/providers/models';
import { buildBanana3Budget } from '../backend/src/shared/banana3BudgetContract.mjs';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { workflowManifestToFragment } from '../src/utils/workflowResource';

const require = createRequire(import.meta.url);
const api = require('../backend/src/providers/seedanceNz.js');
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority.js');
const { recoveryRequest } = require('../backend/src/services/runRecovery.js');
const sharp = require('sharp');
const layer = BANANA3_BUDGET.layersLowprice;
const png = async (r: number) => 'data:image/png;base64,' + (await sharp({ create: { width: 16, height: 16, channels: 3, background: { r, g: 90, b: 100 } } }).png().toBuffer()).toString('base64');

test('video menus, dedicated selectors and profile agreement for six exact discount IDs', () => {
  for (const model of spec.models) {
    const p = SEEDANCE_DISCOUNT.profile(model)!;
    const families = videoModelsForSource('seedance-nz');
    const family = families.find(f => f.apiModelOptions.some(m => m.value === model));
    assert.equal(family?.label, p.v25 ? 'Seedance 2.5' : 'Seedance 2.0');
    assert.ok(!videoModelsForSource('zhenzhen').some(f => f.apiModelOptions.some(m => m.value === model)));
    assert.ok((p.v25 ? SEEDANCE25_MODEL_OPTIONS : SEEDANCE_NZ_MODEL_OPTIONS).some(row => row.value === model));
    assert.deepEqual(p.resolutions, p.v25 || p.mode === 't2v' ? ['480p','720p'] : ['480p','720p','1080p','2k','4k']);
    assert.deepEqual(family?.apiModelOptions.find(m => m.value === model)?.durations, p.durations);
    assert.equal(p.durations.at(-1), p.v25 ? 30 : 15);
  }
  assert.equal(videoModelsForSource('seedance-nz').find(f => f.label === 'Seedance 2.5')?.apiModelOptions[0].value, 'seedance-2.5-global-standard-i2v');
});

test('production submit sends six exact IDs, ordered frames/refs and no unsupported options; polls by GET', async () => {
  const inputs = [await png(110), await png(190)];
  for (const model of spec.models) {
    const profile = SEEDANCE_DISCOUNT.profile(model)!;
    const paths: string[] = [];
    let uploadCount = 0;
    const fetchImpl = async (url: string, init: RequestInit) => {
      paths.push((init.method || 'GET') + ' ' + new URL(url).pathname);
      if (url.endsWith('/v1/files/upload')) return Response.json({ url: 'https://fixture.invalid/' + (++uploadCount) + '.png' });
      if (init.method === 'POST') {
        const body = JSON.parse(String(init.body));
        assert.equal(body.model, model); assert.equal(body.seconds, undefined); assert.equal(body.metadata.duration, -1);
        assert.equal(body.prompt, 'Pan past @Image 1');
        assert.equal(body.metadata.resolution, '480p');
        for (const key of ['seed','generate_audio','return_last_frame','draft','output_format']) {
          assert.equal(body.metadata[key], undefined);
          assert.equal(body[key], undefined);
        }
        const refs = profile.mode === 't2v' ? [] : ['https://fixture.invalid/1.png','https://fixture.invalid/2.png'];
        assert.deepEqual(body.images || body.metadata.content?.map((c: any) => c.image_url.url) || [], refs);
        return Response.json({ id:'fixture-task', model, status:'queued' });
      }
      return Response.json({ status:'completed', model, metadata:{url:'https://fixture.invalid/output.mp4'} });
    };
    const response = await api.submitTask({
      model, prompt:'Pan past @image_1', duration:-1, resolution:'480p', ratio:profile.defaultRatio, seed:17,
      ...(profile.mode === 'i2v' ? { firstFrame:inputs[0], lastFrame:inputs[1] } : profile.mode === 'multi' ? { refImages:inputs } : {}),
    }, 'fixture-key', {fetchImpl, uploadCacheTtlMs:0, uploadIntervalMs:0});
    assert.equal(response.model, model); assert.equal(response.taskType, profile.mode);
    assert.equal((await api.queryTask(response.taskId, 'fixture-key', {fetchImpl})).status, 'succeeded');
    assert.deepEqual(paths.slice(-2), ['POST /v1/videos','GET /v1/videos/fixture-task']);
  }
});

test('rejects wrong inputs before upload, and drops no charged request on old models', async () => {
  const request = { model:'seedance-2.0-discount-t2v', prompt:'A lake at dawn', resolution:'480p', duration:4, ratio:'16:9' };
  const options = { fetchImpl:async () => assert.fail('rejected input reached network') };
  for (const variant of [{resolution:'4k'}, {duration:16}, {duration:4.5}, {generate_audio:false}, {return_last_frame:true}, {draft:true}, {prompt:''}, {refImages:['example']}, {omni_reference_task_type:'edit'}]) {
    await assert.rejects(api.submitTask({...request,...variant}, 'fixture-key', options), (e: any) => e.status===400);
  }
  for (const [model, limit] of [['seedance-2.0-discount-multi',9],['seedance-2.5-discount-multi',30]] as const) {
    await assert.rejects(api.submitTask({...request,model,refImages:Array(limit+1).fill('fixture')}, 'fixture-key', options), (e: any) => e.status===400);
  }
  assert.equal((await api.buildPayload({...request,model:'seedance-2.0-fast-t2v'}, 'fixture-key')).model, 'seedance-2.0-fast-t2v');
  assert.equal((await api.buildPayload({...request,model:'seedance-2.5-flash-t2v'}, 'fixture-key')).model, 'seedance-2.5-flash-t2v');
});

test('Banana 3 Low Price allows 3–6 layers and preserves old decomposition seed behavior', async () => {
  assert.ok(BANANA3_BUDGET_OPTIONS.some(o=>o.value===layer && o.maxReferenceImages===1));
  const ordered = ['bg','left','right'].map(x=>'https://fixture.invalid/'+x+'.png');
  assert.deepEqual(buildBanana3Budget({model:layer,images:['ref'],num_layers:6}).payload,{model:layer,metadata:{resolution:'2K',aspect_ratio:'auto',num_layers:6}});
  for (const x of [{seed:-1}, {num_layers:7}, {layer_descriptions:'one\ntwo'}, {resolution:'8K'}, {images:['a','b']}]) assert.throws(()=>buildBanana3Budget({model:layer,images:['ref'],...x}));
  assert.equal(buildBanana3Budget({model:BANANA3_BUDGET.layers,images:['ref'],seed:0}).payload.seed,0);
  const opts = (model: string, image_urls = ordered) => ({model:layer, fetchImpl:async()=>Response.json({data:{model,status:'SUCCESS',content:{image_urls,layers:image_urls.map((url,zindex)=>({url,zindex}))}}})});
  assert.deepEqual((await api.queryImageTask('fixture-task','fixture-key',opts(layer))).imageUrls,ordered);
  await assert.rejects(api.queryImageTask('fixture-task','fixture-key',opts(BANANA3_BUDGET.layers)), /different image model/);
  await assert.rejects(api.queryImageTask('fixture-task','fixture-key',opts(layer,ordered.slice(0,1))), /完整/);
});

test('all 13 workflow fragments reopen without credentials and match the selected model and recovery route', () => {
  for (const model of [...spec.models,layer]) {
    const v25 = model.startsWith('seedance-2.5-');
    const names = model===layer ? [model] : [model, model+(v25?'-sd25':'-sd20')];
    for (const name of names) {
      const raw = readFileSync(new URL('../docs/workflows/'+name+'.json',import.meta.url),'utf8');
      assert.doesNotMatch(raw,/sk-[\w-]{16,}|task_[\w-]{10,}|https?:\/\//);
      const graph=workflowManifestToFragment(JSON.parse(raw));assert.ok(graph);
      const node=graph.nodes.find(n=>n.id==='generate')!;
      assert.equal(node.type, model===layer?'image':name===model?'video':v25?'seedance25':'seedance');
      assert.deepEqual(providerDeclarationForNode(node),{provider:'seedance-nz',model});
      const descriptor=inferRunRecoveryDescriptor({provider:'seedance-nz',model,taskId:'fixture-task'});assert.ok(descriptor);
      const next=recoveryRequest('http://127.0.0.1:1234',descriptor);
      assert.equal(next.options.method,'GET');
      assert.match(next.url,model===layer?new RegExp('image/seedance-nz/status/fixture-task\\?model='+model+'$'):/seedance\/query\?taskId=fixture-task&taskProvider=seedance-nz$/);
    }
  }
});
