import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { BANANA3_BUDGET_OPTIONS, videoModelsForSource } from '../src/providers/models';
import { banana3Budget, buildBanana3Budget, readBanana3Layers } from '../backend/src/shared/banana3BudgetContract.mjs';
import { H3_TURBO, buildH3VideoRequest } from '../src/utils/h3Turbo';
import { inferRunRecoveryDescriptor } from '../src/utils/runRecovery';
import { workflowManifestToFragment } from '../src/utils/workflowResource';

const require = createRequire(import.meta.url);
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority.js');
const { recoveryRequest } = require('../backend/src/services/runRecovery.js');
const fast = H3_TURBO.contract.charswapFastToken;

test('Fast Swap uses exactly a photo and a source MP4; stale frontend prompt never leaves the node', () => {
  assert.ok(videoModelsForSource('seedance-nz').some(f => f.apiModelOptions.some(m => m.value === fast.model)));
  assert.ok(!videoModelsForSource('zhenzhen').some(f => f.apiModelOptions.some(m => m.value === fast.model)));
  const req = buildH3VideoRequest(fast.model, 'stale prompt', ['picture'], [], ['clip'], { h3ComfyDurationMode: 'frames', h3ComfySeed: 42 }, 5, '768p', 'auto');
  assert.deepEqual(H3_TURBO.build(req), { model: fast.model, seconds: '5', images: ['picture'], metadata: { video_url: ['clip'] } });
  for (const invalid of [{ prompt: 'text' }, { videos: [] }, { images: ['a', 'b'] }, { audios: ['audio'] }, { seconds: '4' }, { ratio: '16:9' }, { resolution: '480p' }, { seed: 42 }, { frames: 124 }]) {
    assert.throws(() => H3_TURBO.build({ ...req, ...invalid }));
  }
});

test('Budget Banana 3 validates distinct Low Price and Decomposition contracts', () => {
  const L = banana3Budget.lowprice;
  const D = banana3Budget.layers;
  assert.deepEqual(BANANA3_BUDGET_OPTIONS.map(o => o.value), [L, banana3Budget.standard, D, banana3Budget.layersLowprice]);
  const low = buildBanana3Budget({ model: L, prompt: 'lighthouse', images: Array(14).fill('same-file'), resolution: '8k' });
  assert.equal(low.payload.resolution, '8K'); assert.equal(low.images.length, 14); assert.equal(low.payload.aspect_ratio, 'auto');
  assert.throws(() => buildBanana3Budget({ model: L, prompt: '', images: [] }));
  assert.throws(() => buildBanana3Budget({ model: L, prompt: 'valid', seed: 1 }));
  assert.throws(() => buildBanana3Budget({ model: L, prompt: 'valid', images: Array(15).fill('a') }));
  assert.deepEqual(buildBanana3Budget({ model: D, images: ['source'], seed: 0, layer_descriptions: 'Background\nMoon\nClouds' }).payload, {
    model: D, seed: 0, metadata: { layers: ['Background', 'Moon', 'Clouds'], resolution: '2K', aspect_ratio: 'auto' },
  });
  assert.throws(() => buildBanana3Budget({ model: D, images: [] }));
  assert.throws(() => buildBanana3Budget({ model: D, images: ['source'], resolution: '8k' }));
  const urls = [0, 1, 2].map(i => 'https://fixture.invalid/' + i + '.png');
  const sorted = urls.map((url, zindex) => ({ url, zindex }));
  assert.deepEqual(readBanana3Layers({ image_urls: urls, layers: [...sorted].reverse() }), { urls, layers: sorted });
  assert.throws(() => readBanana3Layers({ image_url: urls[0] }));
  assert.throws(() => readBanana3Layers({ image_urls: urls, layers: [sorted[0], sorted[0], sorted[2]] }));
});

test('production query accepts ordered full layer results after restart and rejects mismatched identity', async () => {
  const { queryImageTask } = require('../backend/src/providers/seedanceNz.js');
  const urls = [0, 1, 2].map(i => 'https://fixture.invalid/' + i + '.png');
  const model = banana3Budget.layers;
  const fetchImpl = async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.seedance.nz/v1/image/generations/fixture-task');
    assert.notEqual(init.method, 'POST');
    return Response.json({ data: { model, status:'SUCCESS', content: { image_url: urls[0], image_urls: urls, layers: urls.map((url, zindex) => ({ zindex, url })) } } });
  };
  const result = await queryImageTask('fixture-task', 'fixture-key', { model, fetchImpl });
  assert.equal(result.status, 'succeeded'); assert.deepEqual(result.imageUrls, urls);
  assert.deepEqual(result.layers.map((layer: { zindex: number }) => layer.zindex), [0, 1, 2]);
  await assert.rejects(queryImageTask('fixture-task', 'fixture-key', { model,
    fetchImpl: async () => Response.json({ data: { model: banana3Budget.lowprice, status: 'SUCCESS', content:{ image_urls: urls } } }),
  }), /different image model/);
});

test('All four saved workflows import, validate provider identity and expose correct query-only recovery', () => {
  for (const name of [fast.model, banana3Budget.layers, banana3Budget.lowprice + '-text', banana3Budget.lowprice + '-edit']) {
    const filename = new URL('../docs/workflows/' + name + '.json', import.meta.url);
    const raw = readFileSync(filename, 'utf8');
    const parsed = workflowManifestToFragment(JSON.parse(raw));
    assert.ok(parsed);
    assert.doesNotMatch(raw, /sk-[\w-]{16,}|task_[\w-]{10,}|https?:\/\//);
    const node = parsed.nodes.find(n => n.id === 'generate')!;
    const model = name.endsWith('-text') || name.endsWith('-edit') ? banana3Budget.lowprice : name;
    assert.deepEqual(providerDeclarationForNode(node), { provider: 'seedance-nz', model });
    const d = inferRunRecoveryDescriptor({ provider:'seedance-nz', model, taskId:'fixture-task' });
    assert.ok(d);
    const get = recoveryRequest('http://localhost', d);
    assert.equal(get.options.method, 'GET');
    if (model === banana3Budget.layers || model === fast.model) assert.ok(get.url.endsWith('model=' + model));
  }
});
