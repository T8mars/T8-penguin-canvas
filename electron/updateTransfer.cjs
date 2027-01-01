'use strict';

// Keep electron-updater in charge of GitHub release selection, signature checks,
// final rename, NSIS/Squirrel handoff and installation. Only replace the byte
// transfer for our single-file releases. Its pending/ is cleared on errors.
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const { computeOperations, OperationKind } = require('electron-updater/out/differentialDownloader/downloadPlanBuilder');

const MiB = 1024 * 1024;
const IDLE_MS = 60_000;
const rangeUnsupported = () => Object.assign(new Error('Range not supported'), { code: 'NO_RANGE' });

async function regularSize(file) {
  const stat = await fsp.lstat(file).catch(e => {
    if (e.code !== 'ENOENT') throw e;
  });
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1) throw new Error('Unexpected update cache entry');
  return stat.size;
}

async function matches(file, { size, sha512 }) {
  if (await regularSize(file) !== size) return false;
  const hash = crypto.createHash('sha512');
  for await (const bytes of fs.createReadStream(file, { highWaterMark: MiB })) hash.update(bytes);
  return hash.digest('base64') === sha512;
}

// Only the current public release URL is used, never a persisted CDN redirect.
// The watchdog covers both waiting for headers and a stalled response body.
async function stream(url, range, receive, { fetch, idleMs = IDLE_MS, token }) {
  const abort = new AbortController();
  const cancel = () => abort.abort();
  let timer;
  function arm() {
    clearTimeout(timer);
    timer = setTimeout(cancel, idleMs);
  }
  token?.on('cancel', cancel);
  try {
    if (token?.cancelled) throw new Error('Update cancelled');
    arm();
    const headers = range ? { Range: 'bytes=' + range.start + '-' + (range.end - 1) } : {};
    const res = await fetch(url.href, { headers, signal: abort.signal, credentials: 'omit', cache: 'no-store' });
    if (res.url && !res.url.startsWith('https://')) throw new Error('Unexpected update redirect');
    if (range && [200, 416].includes(res.status)) throw rangeUnsupported();
    if (res.status !== (range ? 206 : 200)) throw new Error('Update HTTP ' + res.status);
    if (range) {
      const expected = 'bytes ' + range.start + '-' + (range.end - 1) + '/' + range.size;
      if (res.headers.get('content-range') !== expected) throw new Error('Unexpected update range');
    }
    for await (const chunk of res.body) {
      if (abort.signal.aborted) throw new Error('Update transfer interrupted');
      arm();
      await receive(chunk);
    }
  } finally {
    clearTimeout(timer);
    token?.removeListener('cancel', cancel);
    cancel();
  }
}

async function readMap(url, options) {
  const chunks = [];
  let size = 0;
  await stream(url, null, bytes => {
    if ((size += bytes.length) > 12 * MiB) throw new Error('Block map too large');
    chunks.push(bytes);
  }, options);
  return JSON.parse(gunzipSync(Buffer.concat(chunks), { maxOutputLength: 48 * MiB }));
}

// A partial file is always a contiguous prefix of the final installer, even
// when it ends inside a copied block or inside an HTTP range.
async function planFor(target, options) {
  const { old, file, provider, from, version, size } = target;
  const oldSize = old && await regularSize(old);
  if (!oldSize) return null;
  const urls = await provider.getBlockMapFiles(file.url, from, version);
  const before = await readMap(urls[0], options);
  const after = await readMap(urls[1], options);
  if (before.version !== after.version) return null;
  const ops = computeOperations(before, after, { info() {}, warn() {} });
  let offset = 0;
  for (const op of ops) {
    if (!Number.isSafeInteger(op.start) || !Number.isSafeInteger(op.end) ||
        op.start < 0 || op.end <= op.start ||
        (op.kind === OperationKind.COPY && op.end > oldSize) ||
        (op.kind === OperationKind.DOWNLOAD && op.start !== offset)) return null;
    offset += op.end - op.start;
    if (offset > size) return null;
  }
  return offset === size ? ops : null;
}

async function transfer(target, destination, options) {
  const { part, file, size } = target;
  let pos = (await regularSize(part)) ?? 0;
  if (pos > size) { await fsp.unlink(part); pos = 0; }
  let last = 0;
  const report = () => {
    const now = Date.now();
    if (pos < size && now - last < 300) return;
    last = now;
    options.progress?.({ total: size, transferred: pos, percent: pos * 100 / size });
  };
  async function write(input, limit) {
    if (options.token?.cancelled) throw new Error('Update cancelled');
    if (pos + input.length > limit) throw new Error('Update response exceeds expected size');
    for (let i = 0; i < input.length;) {
      const { bytesWritten } = await out.write(input, i, input.length - i, pos);
      if (!bytesWritten) throw new Error('Update write stalled');
      i += bytesWritten;
      pos += bytesWritten;
    }
    report();
  }
  const out = await fsp.open(part, pos ? 'r+' : 'w', 0o600);
  try {
    report();
    const ops = pos < size && await planFor(target, options).catch(() => null);
    const receive = async (end, useRange) => {
      const range = useRange ? { start: pos, end, size } : null;
      await stream(file.url, range, bytes => write(bytes, end), options);
      if (pos !== end) throw new Error('Incomplete update response');
    };
    let offset = 0;
    try {
      for (const op of ops || []) {
        const start = offset;
        offset += op.end - op.start;
        if (offset <= pos) continue;
        if (op.kind === OperationKind.DOWNLOAD) {
          await receive(offset, true);
        } else {
          const input = fs.createReadStream(target.old, {
            start: op.start + pos - start, end: op.end - 1, highWaterMark: MiB,
          });
          for await (const bytes of input) await write(bytes, offset);
          if (pos !== offset) throw rangeUnsupported();
        }
      }
      if (pos < size) await receive(size, pos > 0);
    } catch (error) {
      if (error.code !== 'NO_RANGE') throw error;
      // Never append a full HTTP 200 to a prefix or blindly accept a 416.
      await out.truncate(0);
      pos = 0;
      await receive(size, false);
    }
    await out.sync();
  } finally {
    await out.close();
  }
  if (!await matches(part, target)) {
    await fsp.unlink(part);
    // A wrong local base can poison a differential rebuild. Retry on demand
    // without the old installer, including across app restarts.
    await fsp.writeFile(part + '.full', '', { flag: 'wx' }).catch(() => {});
    throw Object.assign(new Error('Update SHA-512 mismatch'), { code: 'UPDATE_INTEGRITY' });
  }
  await fsp.rename(part, destination);
  await fsp.unlink(part + '.full').catch(() => {});
}

function attach(updater, platform, fetch = (...args) =>
  require('electron-updater/out/electronHttpExecutor').getNetSession().fetch(...args)) {
  if (!['win32', 'darwin'].includes(platform)) return;
  const mac = platform === 'darwin';
  const nativeDifferential = updater.differentialDownloadInstaller.bind(updater);
  let current;
  // MacUpdater skips the differential hook on a clean installation.
  // Use the same stream for its first ZIP; never intercept metadata or other files.
  if (mac) {
    const executor = updater.httpExecutor;
    const nativeDownload = executor.download.bind(executor);
    executor.download = async (url, dest, opts) => {
      const t = current;
      if (!t || url.href !== t.file.url.href || opts.sha512 !== t.sha512) {
        return nativeDownload(url, dest, opts);
      }
      await transfer(t, dest, { fetch, token: opts.cancellationToken, progress: opts.onProgress });
      return dest;
    };
  }
  updater.differentialDownloadInstaller = async function (file, opts, dest, provider, oldName) {
    const t = current;
    if (!t || file.url.href !== t.file.url.href || file.info.sha512 !== t.sha512) {
      return nativeDifferential(file, opts, dest, provider, oldName);
    }
    const old = (await regularSize(t.part + '.full')) === null ? path.join(t.helper.cacheDir, oldName) : null;
    await transfer({ ...t, old }, dest, {
      fetch, token: opts.cancellationToken, progress: p => updater.emit('download-progress', p),
    });
    return false;
  };
  return {
    async select(info) {
      current = null;
      if (!info) return;
      const provider = updater.updateInfoAndProvider.provider;
      const candidates = provider.resolveFiles(info).filter(f => f.url.pathname.endsWith(mac ? '.zip' : '.exe'));
      if (candidates.length !== 1 || candidates[0].packageInfo) throw new Error('Unexpected update asset list');
      const file = candidates[0];
      const { size, sha512 } = file.info;
      const name = path.basename(decodeURIComponent(file.url.pathname));
      if (file.url.protocol !== 'https:' || !Number.isSafeInteger(size) || size <= 0 || !/^[\w+/]{86}==$/.test(sha512) ||
          !/^[\w.-]+\.(exe|zip)$/.test(name)) throw new Error('Invalid update metadata');
      const helper = await updater.getOrCreateDownloadHelper();
      const key = crypto.createHash('sha256').update(JSON.stringify([info.version, name, size, sha512])).digest('hex');
      const part = path.join(helper.cacheDir, 't8-' + key + '.part');
      const pending = path.join(helper.cacheDirForPendingUpdate, name);
      current = { helper, provider, file, size, sha512, version: info.version, from: updater.app.version, pending, part };
      for (const entry of await fsp.readdir(helper.cacheDir).catch(() => [])) {
        if (/^t8-[a-f0-9]{64}\.part(?:\.full)?$/.test(entry) && !entry.startsWith('t8-' + key + '.')) {
          await fsp.unlink(path.join(helper.cacheDir, entry)).catch(() => {});
        }
      }
      if (!await matches(pending, current)) {
        // Avoid electron-updater's in-process "exists only" shortcut.
        if (helper.file === pending) updater.downloadedUpdateHelper = null;
        return false;
      }
      await fsp.unlink(part).catch(() => {});
      await fsp.unlink(part + '.full').catch(() => {});
      if (!mac && await updater.verifySignature(pending) != null) throw new Error('Update signature mismatch');
      await helper.setDownloadedFile(pending, null, info, file, name, false);
      const event = { ...info, downloadedFile: pending };
      if (mac) await updater.updateDownloaded(file, event);
      else updater.emit('update-downloaded', event);
      return true;
    },
    async progress() {
      if (!current) return null;
      const transferred = await regularSize(current.part);
      if (!transferred || transferred > current.size) return null;
      return { transferred, total: current.size, percent: transferred * 100 / current.size, bytesPerSecond: 0 };
    },
    async valid() {
      return !!current && updater.downloadedUpdateHelper?.file === current.pending && await matches(current.pending, current);
    },
  };
}

module.exports = { attach, transfer };
