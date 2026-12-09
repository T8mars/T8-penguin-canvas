import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import test from 'node:test';
import { resolveComfyComboValue } from '../backend/src/shared/comfyuiComboValue.mjs';

const require = createRequire(import.meta.url);
const express = require('../backend/node_modules/express');
const comfyui = require('../backend/src/providers/comfyui.js');
const settings = require('../backend/src/routes/settings.js');
const externalRouter = require('../backend/src/routes/externalProviders.js');

const newChoices = ['1:1 (Square)', '16:9 (Widescreen)', '9:16 (Portrait Widescreen)'];
const oldChoices = ['1:1', '16:9', '9:16'];
const ratioTarget = { classType: 'ResolutionSelector', fieldName: 'aspect_ratio' };
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

async function withServer(handler: (req: IncomingMessage, res: ServerResponse) => unknown, fn: (url: string) => Promise<void>) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    server.closeAllConnections();
    await once(server, 'close');
  }
}

test('live enum matcher keeps the exact typed option and only reconciles unambiguous ResolutionSelector labels', () => {
  const resolve = (value: unknown, options = newChoices) => resolveComfyComboValue('ResolutionSelector', 'aspect_ratio', value, options);
  assert.equal(resolve('16:9'), '16:9 (Widescreen)');
  assert.equal(resolve('16:9 (Widescreen)', oldChoices), '16:9');
  assert.equal(resolve('16:9', ['16:9', ...newChoices]), '16:9');
  assert.equal(resolve('16:9', ['16:9 (Widescreen)', '16:9 (Cinema)']), undefined);
  assert.equal(resolve('16:10'), undefined);
  assert.equal(resolve('16:9 (Different)'), undefined);
  assert.equal(resolveComfyComboValue('Custom', 'aspect_ratio', '16:9', newChoices), undefined);
  assert.equal(resolveComfyComboValue('ResolutionSelector', 'not_aspect_ratio', '16:9', newChoices), undefined);
  assert.equal(resolveComfyComboValue('Custom', 'choice', '2', [2]), 2);
  assert.equal(resolveComfyComboValue('Custom', 'choice', '2', [2, '2']), '2');
});

test('ComfyUI generation uses the current schema before a single POST; legacy, unavailable and unknown cases stay distinct', async () => {
  for (const { declared, currentValue, expectedValue, expectedCode, live } of [
    { declared: newChoices, currentValue: '16:9', expectedValue: '16:9 (Widescreen)', expectedCode: 'completed', live: true },
    { declared: oldChoices, currentValue: '16:9 (Widescreen)', expectedValue: '16:9', expectedCode: 'completed', live: true },
    { declared: oldChoices, currentValue: '16:9', expectedValue: '16:9', expectedCode: 'completed', live: false },
    { declared: newChoices, currentValue: '16:10', expectedValue: '16:10', expectedCode: 'comfyui_invalid_option', live: true },
    { declared: ['16:9 (Widescreen)', '16:9 (Cinema)'], currentValue: '16:9', expectedValue: '16:9', expectedCode: 'comfyui_invalid_option', live: true },
  ]) {
    const calls: Array<{ method?: string; url?: string; prompt?: any }> = [];
    await withServer(async (req, res) => {
      const call = { method: req.method, url: req.url, prompt: undefined as any };
      calls.push(call);
      res.setHeader('Content-Type', 'application/json');
      const write = (value: unknown, status = 200) => { res.statusCode = status; res.end(JSON.stringify(value)); };
      if (req.url === '/comfy/object_info/ResolutionSelector') return live ? write({
        ResolutionSelector: { input: { required: { aspect_ratio: ['COMBO', { options: declared }] } } },
      }) : write({}, 404);
      if (req.url === '/comfy/object_info/EmptyLatentImage') return write({ EmptyLatentImage: { input: { required: {} } } });
      if (req.url === '/comfy/prompt') {
        let body = '';
        for await (const chunk of req) body += chunk;
        call.prompt = JSON.parse(body).prompt;
        return declared.includes(call.prompt[5].inputs.aspect_ratio)
          ? write({ prompt_id: 'job' })
          : write({ node_errors: { 5: { class_type: 'ResolutionSelector', errors: [{ type: 'value_not_in_list', details: 'aspect_ratio: value not in list' }] } } }, 400);
      }
      if (req.url === '/comfy/history/job') return write({ job: { outputs: { 8: { text: 'fixture succeeded' } } } });
      return write({}, 404);
    }, async (url) => {
      const workflowJson = {
        5: { class_type: 'ResolutionSelector', inputs: { aspect_ratio: '1:1', megapixels: 1 } },
        6: { class_type: 'EmptyLatentImage', inputs: { width: ['5', 0], height: ['5', 1] } },
      };
      const before = structuredClone(workflowJson);
      const provider = {
        id: 'test',
        baseUrl: `${url}/comfy/`,
        comfyuiConfig: { workflows: [{
          id: 'fixture', workflowJson, fields: [{ nodeId: '5', fieldName: 'aspect_ratio', source: 'aspect_ratio', options: oldChoices }],
        }] },
      };
      const generated = await comfyui.generateImage(provider, { providerModel: 'fixture', providerParams: { aspect_ratio: currentValue } }, { pollIntervalMs: 1 });
      assert.equal(generated.code, expectedCode);
      assert.deepEqual(workflowJson, before);
      assert.deepEqual(calls.filter((call) => call.method === 'GET').map((call) => call.url),
        expectedCode === 'completed' ? ['/comfy/object_info/ResolutionSelector', '/comfy/history/job'] : ['/comfy/object_info/ResolutionSelector']);
      const submits = calls.filter((call) => call.method === 'POST');
      assert.equal(submits.length, 1);
      assert.equal(submits[0].prompt[5].inputs.aspect_ratio, expectedValue);
      assert.deepEqual(submits[0].prompt[6].inputs, before[6].inputs);
      if (expectedCode !== 'completed') {
        assert.match(generated.error, /#5.*aspect_ratio/);
        assert.match(generated.error, /刷新节点参数/);
      } else {
        assert.equal(generated.text, 'fixture succeeded');
      }
    });
  }
});

test('definition lookup projects only requested scalar fields; legacy tuples, empty choices and non-combo inputs are distinct', async () => {
  const hits: string[] = [];
  const server = { baseUrl: 'http://127.0.0.1:8188' };
  const result = await comfyui.readProviderCombos(server, [
    ratioTarget, ratioTarget,
    ...['choice', 'empty', 'number', 'media', 'multi', 'remote', 'unknown'].map((fieldName) => ({ classType: 'Legacy', fieldName })),
    { classType: 'Missing', fieldName: 'whatever' },
    { classType: '../settings', fieldName: 'value' },
  ], {
    fetchImpl: async (url: string, options: RequestInit) => {
      assert.equal(options.redirect, 'error');
      assert.equal(options.method, 'GET');
      hits.push(url.split('/').pop()!);
      if (url.endsWith('/ResolutionSelector')) return json({ ResolutionSelector: { input: { required: { aspect_ratio: ['COMBO', { options: newChoices }] } } } });
      if (url.endsWith('/Legacy')) return json({ Legacy: { input: { optional: {
        choice: [[1, '1', 'native'], {}], empty: ['COMBO', { options: [] }], number: ['FLOAT', {}],
        media: [['server.png'], { image_upload: true }], multi: ['COMBO', { options: ['a'], multiselect: true }],
        remote: ['COMBO', { options: ['a'], remote: {} }], secret: [['not requested']],
      } } } });
      return json({}, 404);
    },
  });
  assert.deepEqual(hits.sort(), ['Legacy', 'Missing', 'ResolutionSelector']);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    status: 'partial',
    fields: { ResolutionSelector: { aspect_ratio: newChoices }, Legacy: { choice: [1, '1', 'native'], empty: [], number: null } },
  });
});

test('metadata GET refuses redirects and oversized streams, and cancellation does not trigger additional GETs', async () => {
  let fallbackCalls = 0;
  await withServer((req, res) => {
    if (req.url === '/private') {
      fallbackCalls++;
      res.end();
    } else if (req.url?.endsWith('/Redirect')) {
      res.writeHead(302, { Location: '/private' }).end();
    } else {
      res.write(' '.repeat(300_000));
      res.end(' '.repeat(300_000));
    }
  }, async (url) => {
    const metadata = await comfyui.readProviderCombos({ baseUrl: url }, [ratioTarget, { ...ratioTarget, classType: 'Redirect' }]);
    assert.equal(metadata.status, 'unavailable');
    assert.equal(fallbackCalls, 0);
  });
  const controller = new AbortController();
  controller.abort();
  const metadata = await comfyui.readProviderCombos({ baseUrl: 'http://127.0.0.1:8188' }, [ratioTarget], {
    signal: controller.signal,
    fetchImpl() { assert.fail('aborted lookup must not connect'); },
  });
  assert.equal(metadata.status, 'unavailable');
});

test('canvas metadata endpoint uses the enabled saved instance, keeps responses uncached, and ignores a body URL', async () => {
  let upstreamHits = 0;
  await withServer((req, res) => {
    upstreamHits++;
    assert.equal(req.url, '/object_info/ResolutionSelector');
    res.end(JSON.stringify({ ResolutionSelector: { input: { required: { aspect_ratio: [newChoices] } } } }));
  }, async (savedUrl) => {
    const prior = settings.loadSettings;
    settings.loadSettings = () => ({ advancedProviders: [
      { id: 'saved', protocol: 'comfyui', baseUrl: savedUrl, enabled: true },
      { id: 'disabled', protocol: 'comfyui', baseUrl: savedUrl, enabled: false },
    ] });
    try {
      const app = express();
      app.use(express.json());
      app.use('/api/proxy/external', externalRouter);
      await withServer(app, async (backend) => {
        const request = (id: string) => fetch(backend + '/api/proxy/external/comfyui/combos', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            providerId: id, targets: [ratioTarget],
            provider: { id, baseUrl: savedUrl + '/private' },
          }),
        });
        const available = await request('saved');
        assert.equal(available.status, 200);
        assert.equal(available.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await available.json(), { success: true, data: { status: 'ready', fields: { ResolutionSelector: { aspect_ratio: newChoices } } } });
        assert.equal((await request('disabled')).status, 404);
        assert.equal((await request('unregistered')).status, 404);
        assert.equal(upstreamHits, 1);
      });
    } finally {
      settings.loadSettings = prior;
    }
  });
});
