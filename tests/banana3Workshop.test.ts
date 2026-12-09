import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { BANANA3_WORKSHOP as contract, IMAGE_MODELS, isZhenzhenBudgetImageModel } from '../src/providers/models';

const require = createRequire(import.meta.url);
const { providerDeclarationForNode } = require('../backend/src/collaboration/runIntentAuthority.js');
const family = IMAGE_MODELS.find(({ id }) => id === contract.family)!;
const catalog = require('../backend/src/shared/creativeModelCatalog.json');

test('Banana 3 is an independent Workshop-only family in UI, catalog and RunIntent', () => {
  const ids = ['gemini-nano-banana-3', 'gemini-nano-banana-3-2k', 'gemini-nano-banana-3-4k', 'gemini-nano-banana-3-8k'];
  assert.equal(family.tabLabel, '香蕉3');
  assert.equal(family.provider, 'zhenzhen');
  assert.equal(family.maxReferenceImages, 14);
  assert.deepEqual(family.apiModelOptions.map(({ value }) => value), ids);
  const imageEntries = catalog.image ?? catalog.models?.image;
  assert.ok(Array.isArray(imageEntries));
  for (const [i, model] of ids.entries()) {
    assert.equal(isZhenzhenBudgetImageModel(model), false);
    assert.deepEqual(family.apiModelOptions[i].sizes, [contract.models[i].size]);
    assert.deepEqual(providerDeclarationForNode({ id: 'n', type: 'image',
      data: { model: family.id, apiModel: model, providerSource: 'zhenzhen', imageBuiltinSource: 'zhenzhen' } }),
    { provider: 'zhenzhen', model });
    const entries = imageEntries.filter((entry: { id: string; model?: string }) => (entry.model || entry.id) === model);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].provider, 'zhenzhen');
  }
});

test('production Workshop proxy routes exact documented payloads and keeps large final native images', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't8-banana3-fixture-'));
  const prevEnv = process.env.T8PC_DEV_DATA_ROOT;
  process.env.T8PC_DEV_DATA_ROOT = dir;
  const config = require('../backend/src/config.js');
  const saved = { SETTINGS_FILE: config.SETTINGS_FILE, OUTPUT_DIR: config.OUTPUT_DIR, ZHENZHEN_BASE_URL: config.ZHENZHEN_BASE_URL };
  const servers: import('node:http').Server[] = [];
  t.after(async () => {
    await Promise.all(servers.map(server => new Promise<void>(resolve => server.close(() => resolve()))));
    Object.assign(config, saved);
    if (prevEnv === undefined) delete process.env.T8PC_DEV_DATA_ROOT;
    else process.env.T8PC_DEV_DATA_ROOT = prevEnv;
    assert.equal(path.dirname(dir), os.tmpdir());
    assert.match(path.basename(dir), /^t8-banana3-fixture-/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const listen = (app: express.Express) => new Promise<string>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      servers.push(server);
      resolve('http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port);
    });
  });
  async function png(color: string) {
    return sharp({ create: { width: 4, height: 4, channels: 3, background: color } }).png().toBuffer();
  }
  const red = (await png('red')).toString('base64');
  const blue = (await png('blue')).toString('base64');
  const raw = randomBytes(1024 * 768 * 3);
  const large = (await sharp(raw, { raw: { width: 1024, height: 768, channels: 3 } }).png().toBuffer()).toString('base64');
  assert.ok(large.length > 2 * 1024 * 1024);
  const calls: Array<{ path: string; body: any; auth?: string; query: unknown }> = [];
  const upstream = express();
  upstream.use(express.json());
  upstream.post(/.*/, (req, res) => {
    calls.push({ path: req.path, body: req.body, auth: req.header('authorization'), query: req.query });
    if (req.path === contract.nativePath) {
      return res.json({ candidates: [{ content: { parts: [
        { thought: true, inlineData: { mimeType: 'image/png', data: red } },
        { text: '![image1](https://unrelated.example/output/not-a-provider-image.png)' },
        { inline_data: { mime_type: 'image/png', data: large } },
      ] } }] });
    }
    return res.json({ data: [{ b64_json: blue }] });
  });
  config.ZHENZHEN_BASE_URL = await listen(upstream);
  config.SETTINGS_FILE = path.join(dir, 'settings.json');
  config.OUTPUT_DIR = path.join(dir, 'output');
  fs.mkdirSync(config.OUTPUT_DIR);
  fs.writeFileSync(config.SETTINGS_FILE, JSON.stringify({ nanoBananaApiKey: 'fixture-nano-key', zhenzhenSd2ApiKey: 'fixture-other-channel' }));
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use('/api/proxy', require('../backend/src/routes/proxy.js'));
  const base = await listen(app);
  const submit = (model: string, images: string[], aspectRatio = '1:1') =>
    fetch(`${base}/api/proxy/image/submit`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: family.id, apiModel: model, image_size: '512', prompt: 'test', n: 1, images, aspect_ratio: aspectRatio }),
    });
  for (const tier of contract.models) {
    const response = await submit(tier.id, []);
    assert.equal(response.status, 200);
    const result: any = await response.json();
    assert.equal(result.data.sync, true);
    const call = calls.at(-1)!;
    assert.equal(call.path, contract.generationsPath);
    assert.deepEqual(call.query, {});
    assert.equal(call.auth, 'Bearer fixture-nano-key');
    assert.deepEqual(call.body, { model: tier.id, prompt: 'test', aspect_ratio: '1:1', image_size: tier.size });
  }
  const inputs = [red, blue, red];
  const refs = inputs.map(b64 => 'data:image/png;base64,' + b64);
  let response = await submit(contract.models.at(-1)!.id, refs, '4:1');
  assert.equal(response.status, 200);
  const reply: any = await response.json();
  assert.equal(reply.data.urls.length, 1);
  const output = fs.readFileSync(path.join(config.OUTPUT_DIR, path.posix.basename(reply.data.urls[0])));
  assert.equal(output.toString('base64'), large);
  assert.equal(calls.at(-1)?.path, contract.nativePath);
  assert.deepEqual(calls.at(-1)?.query, {});
  assert.equal(calls.at(-1)?.auth, 'Bearer fixture-nano-key');
  assert.deepEqual(calls.at(-1)?.body, {
    contents: [{ role: 'user', parts: [...inputs.map(data => ({ inlineData: { mimeType: 'image/png', data } })), { text: 'test' }] }],
    generationConfig: { imageConfig: { aspectRatio: '4:1', imageSize: '8K' }, responseModalities: ['IMAGE'] },
  });
  const accepted = calls.length;
  response = await submit(contract.models[0].id, [], '4:1');
  assert.equal(response.status, 400);
  await response.json();
  response = await submit(contract.models[0].id, Array(15).fill(refs[0]));
  assert.equal(response.status, 400);
  await response.json();
  response = await submit(contract.models[0].id, [refs[0], '/files/output/missing.png']);
  assert.ok(!response.ok);
  await response.json();
  assert.equal(calls.length, accepted);
});
