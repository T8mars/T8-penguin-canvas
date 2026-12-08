import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n';
import { localizeApiError } from '../src/i18n/apiErrors';
import CanvasStartupFeedback from '../src/components/CanvasStartupFeedback';
import CanvasDatabaseUpgradeHelp from '../src/components/CanvasDatabaseUpgradeHelp';
import { useCanvasStore } from '../src/stores/canvas';
import { ApiRequestError, canvasDatabaseRecoveryPlanFromError, canvasDatabaseVersionMismatchFromError } from '../src/services/api';
import { deriveCanvasStartupReadiness, INITIAL_CANVAS_SURFACE_READINESS } from '../src/utils/canvasStartupReadiness';

const require = createRequire(import.meta.url);
const { mapCanvasMutationError } = require('../backend/src/services/canvasPatch.js');
const { normalizeApiErrorPayload } = require('../backend/src/utils/apiErrorEnvelope.js');
const code = 'project_database_schema_too_new';
const versions = { foundVersion: 33, supportedVersion: 32 };
const input = {
  backendStatus: 'ok' as const, catalogBootstrapped: true, catalogLoading: false,
  catalogError: null, activeCanvasId: 'fixture-canvas', surface: INITIAL_CANVAS_SURFACE_READINESS,
};

test('schema mismatch preserves 409 and only validated version metadata across the API envelope', async () => {
  const mapped = mapCanvasMutationError({
    code, status: 409, ...versions, message: 'C:\\private\\project.sqlite3', token: 'not-public',
  });
  const payload = normalizeApiErrorPayload(mapped.body, mapped.status);
  const error = new ApiRequestError(payload.error, mapped.status, payload);
  assert.equal(mapped.status, 409);
  assert.equal(error.code, code);
  assert.equal(error.messageKey, 'canvas.state.schemaTooNewWithVersions');
  assert.deepEqual(error.params, { status: 409, ...versions });
  assert.deepEqual(canvasDatabaseVersionMismatchFromError(error), versions);
  assert.doesNotMatch(JSON.stringify(payload), /private|not-public|sqlite3|recovery/);
  await i18n.changeLanguage('en-US');
  assert.match(localizeApiError(error), /schema 33.*schema 32/);
  await i18n.changeLanguage('zh-CN');
});

test('older envelopes get generic upgrade help without guessing from text or enabling recovery', () => {
  const recovery = {
    available: true, planId: 'f94ae63a-f3f5-4258-88cd-eecefb107aea', expiresAt: Date.now() + 60_000,
    potentiallyDiscardedWriteCount: 1, reasons: ['fixture'],
  };
  const old = new ApiRequestError('old backend', 409, { code, recovery });
  assert.deepEqual(canvasDatabaseVersionMismatchFromError(old), { foundVersion: null, supportedVersion: null });
  assert.equal(canvasDatabaseRecoveryPlanFromError(old), null);
  const unrelated = new ApiRequestError('schema 33 vs 32', 409, { code: 'revision_conflict', recovery });
  assert.equal(canvasDatabaseVersionMismatchFromError(unrelated), null);
  assert.ok(canvasDatabaseRecoveryPlanFromError(unrelated));
  assert.equal(canvasDatabaseVersionMismatchFromError(new ApiRequestError('mismatched status', 500, { code })), null);
  for (const params of [
    { foundVersion: '33', supportedVersion: 32 },
    { foundVersion: 32, supportedVersion: 33 },
    { foundVersion: 33, supportedVersion: 0 },
    { foundVersion: 33.7, supportedVersion: 32 },
    { foundVersion: Number.MAX_SAFE_INTEGER + 1, supportedVersion: 32 },
  ]) {
    const mapped = mapCanvasMutationError({ code, ...params, message: 'C:\\private\\project.sqlite3' });
    assert.equal(mapped.status, 409);
    assert.equal(mapped.body.messageKey, 'canvas.state.schemaTooNew');
    assert.equal(mapped.body.params, undefined);
    assert.doesNotMatch(mapped.body.error, /sqlite3/);
    assert.deepEqual(canvasDatabaseVersionMismatchFromError(new ApiRequestError('', 409, { code, params })), {
      foundVersion: null, supportedVersion: null,
    });
  }
});

test('catalog bootstrap keeps schema mismatch non-interactive until a successful refresh', async (t) => {
  const state = useCanvasStore.getState();
  t.after(() => useCanvasStore.setState(state));
  let incompatible = true;
  const requests: Array<{ url: string; method: string }> = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url: String(url), method: init?.method ?? 'GET' });
    return incompatible
      ? Response.json({ code, params: versions }, { status: 409 })
      : Response.json({ success: true, data: [] });
  });
  await state.bootstrapCanvases(true);
  const failure = useCanvasStore.getState();
  assert.equal(failure.bootstrapped, false);
  assert.deepEqual(failure.catalogVersionMismatch, versions);
  const blocked = deriveCanvasStartupReadiness({
    ...input, catalogBootstrapped: failure.bootstrapped, catalogError: failure.error,
    catalogVersionMismatch: failure.catalogVersionMismatch,
  });
  assert.equal(blocked.stage, 'catalog-error');
  assert.equal(blocked.canCreateCanvas, false);
  assert.equal(blocked.canAddNodes, false);
  const withCachedList = deriveCanvasStartupReadiness({ ...input, catalogVersionMismatch: versions });
  assert.equal(withCachedList.canCreateCanvas, false);
  const documentFailure = deriveCanvasStartupReadiness({
    ...input, surface: { ...INITIAL_CANVAS_SURFACE_READINESS, phase: 'failed', canvasId: input.activeCanvasId, versionMismatch: versions },
  });
  assert.equal(documentFailure.stage, 'canvas-error');
  assert.equal(documentFailure.canCreateCanvas, false);
  assert.equal(documentFailure.canAddNodes, false);
  incompatible = false;
  await state.bootstrapCanvases(true);
  assert.equal(useCanvasStore.getState().catalogVersionMismatch, null);
  assert.equal(useCanvasStore.getState().bootstrapped, true);
  assert.ok(requests.every(({ url, method }) => /^\/api\/canvas\/directory\?/.test(url) && method === 'GET'));
  assert.equal(requests.length, 2);
});

test('startup renders bilingual upgrade links and preserves retry for ordinary failures', async () => {
  const failure = deriveCanvasStartupReadiness({ ...input, catalogVersionMismatch: versions });
  const markup = () => renderToStaticMarkup(createElement(CanvasStartupFeedback, {
    readiness: failure, notice: null, retrying: false, onRetry: () => assert.fail('no retry for schema mismatch'),
  }));
  await i18n.changeLanguage('zh-CN');
  assert.match(markup(), /schema 33.*schema 32/);
  assert.match(markup(), /不要删除数据/);
  assert.match(markup(), /href="https:\/\/github\.com\/T8mars\/T8-penguin-canvas\/releases\/latest"/);
  assert.match(markup(), /href="https:\/\/github\.com\/T8mars\/T8-penguin-canvas\/blob\/main\/docs\/troubleshooting\.md"/);
  assert.doesNotMatch(markup(), /<button|DesktopDataStorage/);
  await i18n.changeLanguage('en-US');
  assert.match(markup(), /Open the latest official release/);
  const older = renderToStaticMarkup(createElement(CanvasDatabaseUpgradeHelp, {
    mismatch: { foundVersion: null, supportedVersion: null },
  }));
  assert.doesNotMatch(older, /\{\{|schema null/);
  const transient = renderToStaticMarkup(createElement(CanvasStartupFeedback, {
    readiness: deriveCanvasStartupReadiness({ ...input, catalogBootstrapped: false, catalogError: 'offline' }),
    notice: null, retrying: false, onRetry: () => {},
  }));
  assert.match(transient, /<button/);
  assert.match(transient, /offline/);
  assert.doesNotMatch(transient, /releases\/latest/);
  await i18n.changeLanguage('zh-CN');
});
