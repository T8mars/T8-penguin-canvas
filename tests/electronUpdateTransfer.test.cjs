'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { gzipSync } = require('node:zlib');
const { NsisUpdater } = require('electron-updater');
const { transfer, attach } = require('../electron/updateTransfer.cjs');

const main = fs.readFileSync(require.resolve('../electron/main.cjs'), 'utf8').replace(/\r\n/g, '\n');
const catalog = require('../electron/i18n-catalog.json')['zh-CN'];
const text = key => key.split('.').reduce((a, k) => a[k], catalog);
const bytes = Buffer.from('abcdefghij');
const sha = data => crypto.createHash('sha512').update(data).digest('base64');
const logger = { info() {}, debug() {}, warn() {}, error() {} };
const filename = 'T8-PenguinCanvas-Setup-3.7.4.exe';
const url = new URL('https://example.test/' + filename);
const validInfo = () => ({ version: '3.7.4', files: [{ url: filename, size: bytes.length, sha512: sha(bytes) }] });
function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't8-updater-test-'));
  t.after(() => {
    assert.equal(path.dirname(dir), os.tmpdir());
    assert.match(path.basename(dir), /^t8-updater-test-[a-zA-Z0-9]+$/);
    fs.rmSync(dir, { recursive: true, maxRetries: 3 });
  });
  return dir;
}
function target(t) {
  const dir = scratch(t);
  return {
    part: path.join(dir, 'installer.part'), file: { url }, size: bytes.length,
    sha512: sha(bytes), dest: path.join(dir, 'download.bin'),
  };
}
const partial = (start, end = bytes.length, body = bytes.subarray(start, end)) =>
  new Response(body, { status: 206, headers: { 'Content-Range': 'bytes ' + start + '-' + (end - 1) + '/' + bytes.length } });

function fixture(dir, fetch, info = validInfo()) {
  const adapter = { isPackaged: true, version: '3.7.3', userDataPath: dir, baseCachePath: dir, whenReady: async () => {} };
  const updater = new NsisUpdater(null, adapter);
  updater.loadUpdateConfig = async () => ({ updaterCacheDirName: 'cache' });
  const provider = {
    resolveFiles: data => data.files.map(f => ({ url: new URL(f.url, url), info: f })),
  };
  const feed = { info, checks: 0 };
  updater.getUpdateInfoAndProvider = async () => {
    feed.checks++;
    if (feed.fail) throw Error('offline');
    return { provider, info: feed.info };
  };
  let calls = 0;
  updater.quitAndInstall = () => { calls++; };
  const events = [];
  const ctx = vm.createContext({
    require: k => {
      if (k === 'electron-updater') return { autoUpdater: updater };
      if (k === 'electron-log') return logger;
      assert.equal(k, './updateTransfer.cjs');
      return { attach: (up, os) => attach(up, os, fetch) };
    },
    process: { platform: 'win32' }, APP_VERSION: adapter.version, electronT: text, dbgLog() {},
    backendShutdownPromise: null, electronQuitRequested: false, electronQuitFinalizationPromise: null,
    dataStorageRestartPending: false, ELECTRON_SINGLE_INSTANCE_OWNER: true,
    mainWindow: { isDestroyed: () => false, webContents: { send: (_, state) => events.push(state) } },
    mainWindowCloseGate: { request() { calls++; return false; }, cancelApproval() {} },
    isPackaged: () => true, normalizeError: e => e.message,
  });
  vm.runInContext(main.slice(main.indexOf('let autoUpdater = null;'), main.indexOf('function markElectronStartupStage('))
    + main.slice(main.indexOf('function emitUpdaterStatus('), main.indexOf('function startInitialUpdateCheck()')), ctx);
  return {
    updater, feed, events, calls: () => calls,
    check: () => ctx.checkForUpdatesByUser(), download: () => ctx.downloadAvailableUpdate(),
    install: () => ctx.installDownloadedUpdate(),
  };
}

test('real NsisUpdater: interrupted full download survives pending cleanup, second process resumes and restores', async t => {
  const dir = scratch(t);
  const requests = [];
  const get = async (_, opts) => {
    requests.push(opts.headers.Range);
    return opts.headers.Range ? partial(4) : new Response(bytes.subarray(0, 4));
  };
  let f = fixture(dir, get);
  assert.equal((await f.check()).status.status, 'available');
  const [one, two, busy] = await Promise.all([f.download(), f.download(), f.check()]);
  assert.equal(one.code, 'UPDATER_DOWNLOAD_FAILED');
  assert.equal(one.status.messageKey, 'updater.interrupted');
  assert.equal(one.status.progress.transferred, 4);
  assert.equal(two.code, one.code);
  assert.equal(busy.code, 'UPDATER_BUSY');
  assert.equal(f.feed.checks, 1);
  f = fixture(dir, get);
  const progress = await f.check();
  assert.equal(progress.status.messageKey, 'updater.resumeAvailable');
  assert.equal(progress.status.progress.transferred, 4);
  assert.equal((await f.download()).status.downloaded, true);
  assert.deepEqual(fs.readFileSync(f.updater.installerPath), bytes);
  assert.equal(f.calls(), 0);
  assert.equal((await f.check()).status.status, 'downloaded');
  assert.equal((await f.download()).status.status, 'downloaded');
  f = fixture(dir, get);
  assert.equal((await f.check()).status.status, 'downloaded');
  assert.deepEqual(fs.readFileSync(f.updater.installerPath), bytes);
  assert.ok(!f.events.some(x => x.status === 'available'));
  assert.deepEqual(requests, [undefined, 'bytes=4-9']);
  f.feed.fail = true;
  assert.equal((await f.check()).status.downloaded, true);
  assert.equal((await f.install()).code, 'UPDATER_CANVAS_CLOSE_BLOCKED');
  assert.equal(f.calls(), 1);
});

test('cached bytes must match before install, on recheck and after process restart', async t => {
  const dir = scratch(t);
  let count = 0;
  const get = async () => { count++; return new Response(bytes); };
  const f = fixture(dir, get);
  await f.check(); await f.download();
  const exe = f.updater.installerPath;
  fs.writeFileSync(exe, Buffer.alloc(bytes.length));
  assert.equal((await f.install()).code, 'UPDATER_INVALID_CACHE');
  assert.equal(f.calls(), 0);
  assert.equal((await f.check()).status.status, 'available');
  assert.equal((await f.download()).status.downloaded, true);
  assert.equal(count, 2);
  fs.unlinkSync(exe);
  assert.equal((await fixture(dir, get).check()).status.downloaded, false);
  assert.equal(count, 2);
});

test('no update clears previous target, and stale clicks cannot download or install it', async t => {
  const f = fixture(scratch(t), async () => new Response(bytes));
  await f.check(); await f.download();
  f.feed.info.version = '3.7.3';
  const noUpdate = await f.check();
  assert.equal(noUpdate.status.availableVersion, null);
  assert.equal(noUpdate.status.downloaded, false);
  assert.equal((await f.download()).code, 'UPDATER_CHECK_REQUIRED');
  assert.equal(f.install().code, 'UPDATER_NOT_DOWNLOADED');
  assert.equal(f.calls(), 0);
});

for (const field of ['version', 'sha512', 'size']) test('a changed ' + field + ' cannot append to old bytes', async t => {
  const dir = scratch(t);
  const f = fixture(dir, async () => new Response(bytes.subarray(0, 3)));
  await f.check(); await f.download();
  const info = validInfo();
  if (field === 'version') info.version = '3.7.5';
  if (field === 'size') info.files[0].size++;
  if (field === 'sha512') info.files[0].sha512 = sha('new release');
  const unrelated = path.join(dir, 'cache', 'other.part');
  fs.writeFileSync(unrelated, 'keep');
  const r = await fixture(dir, () => assert.fail('no implicit transfer'), info).check();
  assert.equal(r.status.progress, null);
  assert.equal(r.status.status, 'available');
  assert.equal(fs.readFileSync(unrelated, 'utf8'), 'keep');
});

for (const status of [200, 416]) test('unsupported range ' + status + ' restarts only once without appending', async t => {
  const x = target(t), requests = [];
  fs.writeFileSync(x.part, bytes.subarray(0, 2));
  await transfer(x, x.dest, { fetch: async (_, opts) => {
    requests.push(opts.headers.Range);
    return new Response(bytes, { status: opts.headers.Range ? status : 200 });
  } });
  assert.deepEqual(requests, ['bytes=2-9', undefined]);
  assert.deepEqual(fs.readFileSync(x.dest), bytes);
});

test('wrong Content-Range, timeout and overflow do not commit or damage the old prefix', async t => {
  const x = target(t);
  fs.writeFileSync(x.part, bytes.subarray(0, 4));
  for (const fetch of [
    async () => partial(3),
    async () => partial(4, 10, bytes),
    async (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('timeout')))),
  ]) {
    await assert.rejects(transfer(x, x.dest, { fetch, idleMs: 30 }));
    assert.deepEqual(fs.readFileSync(x.part), bytes.subarray(0, 4));
    assert.ok(!fs.existsSync(x.dest));
  }
});

test('SHA mismatch discards corrupt bytes and can retry without a bad local base', async t => {
  const x = target(t);
  fs.writeFileSync(x.part, 'bad');
  await assert.rejects(transfer(x, x.dest, { fetch: async () => partial(3) }), { code: 'UPDATE_INTEGRITY' });
  assert.ok(!fs.existsSync(x.part) && !fs.existsSync(x.dest));
  await transfer(x, x.dest, { fetch: async () => new Response(bytes) });
  assert.deepEqual(fs.readFileSync(x.dest), bytes);
});

for (const offset of [2, 5, 8]) test('block map resumes inside a copy or delta at ' + offset, async t => {
  const x = target(t);
  const map = label => gzipSync(JSON.stringify({ version: '2', files: [
    { name: 'file', offset: 0, sizes: [3, 4, 3], checksums: ['A', label, 'B'] },
  ] }));
  const old = path.join(path.dirname(x.part), 'old.exe');
  fs.writeFileSync(old, 'abc0000hij');
  fs.writeFileSync(x.part, bytes.subarray(0, offset));
  const requests = [];
  await transfer({ ...x, old, provider: { getBlockMapFiles: () => [new URL('old', url), new URL('new', url)] } },
    x.dest, { fetch: async (href, opts) => {
      if (href !== url.href) return new Response(map(href));
      requests.push(opts.headers.Range);
      return partial(Math.max(3, offset), 7);
    } });
  assert.deepEqual(requests, offset >= 7 ? [] : ['bytes=' + Math.max(3, offset) + '-6']);
  assert.deepEqual(fs.readFileSync(x.dest), bytes);
});

test('Mac ZIP first transfer and cached restore use the native handoff, never start install', async t => {
  const dir = scratch(t), info = validInfo();
  const zip = new URL('T8-mac-arm64.zip', url);
  info.files[0].url = path.basename(zip.pathname);
  const pending = path.join(dir, 'pending');
  fs.mkdirSync(pending);
  const helper = { cacheDir: dir, cacheDirForPendingUpdate: pending, async setDownloadedFile(f) { this.file = f; } };
  let handoffs = 0;
  const updater = {
    app: { version: '3.7.3' }, getOrCreateDownloadHelper: async () => helper, downloadedUpdateHelper: helper,
    updateInfoAndProvider: { provider: { resolveFiles: () => [{ url: zip, info: info.files[0] }] } },
    httpExecutor: { download: () => assert.fail('wrong ZIP') }, differentialDownloadInstaller: () => true,
    async updateDownloaded(file, event) { handoffs++; assert.equal(event.downloadedFile, helper.file); },
  };
  const transferState = attach(updater, 'darwin', async () => new Response(bytes));
  assert.equal(await transferState.select(info), false);
  await updater.httpExecutor.download(zip, path.join(pending, info.files[0].url), info.files[0]);
  assert.equal(await transferState.select(info), true);
  assert.equal(handoffs, 1);
  assert.ok(await transferState.valid());
});
