import * as pmf from '../src/utils/previewMuseFlux';
import * as g26 from '../src/utils/g26Krea';
import * as nov19 from '../src/utils/nov19Models';
import * as nov21 from '../src/utils/nov21Models';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MossImageControls from '../src/components/nodes/MossImageControls';
import i18n from '../src/i18n';
import * as models from '../src/providers/models';
import dec06 from '../backend/src/shared/dec06MediaContract.json';
import { MOSS_IMAGE_CONTRACT, buildMossImageRequest, buildMossJcRequest, buildMossPortraitRequest } from '../src/utils/mossImage';
const source = (name: string) => ts.createSourceFile(name, fs.readFileSync(new URL(`../src/components/nodes/${name}.tsx`, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function expression(file: ts.SourceFile, find: (node: ts.Node) => ts.Expression | undefined, bindings: Record<string, unknown>) {
  const matches: ts.Expression[] = [];
  function visit(node: ts.Node) { const match = find(node); if (match) matches.push(match); ts.forEachChild(node, visit); }
  visit(file); assert.equal(matches.length, 1, 'exactly one production handler');
  return vm.runInNewContext(ts.transpileModule(`(${matches[0].getText(file)})`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
    { dec06, banana3BudgetRequest: undefined, isDec06Image:false, buildMossPortraitRequest, ...models, ...pmf, ...g26, ...nov19, ...nov21, isNewImageTab:false,isPreviewImageTab:false,isFluxImage:false,isMuse:false,isNbLowprice:false,isKlingV4:false,isH3TurboImage:false,isKlingImage:false,isAgnesExternalSelected:false,apiModel:"", MOSS_IMAGE_CONTRACT, buildMossImageRequest, buildMossJcRequest, ...bindings });
}
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

test('production Moss tab and API handlers select exact identity and 9:16 default', () => {
  const patches: any[] = [], file = source('ImageNode');
  const closure = (name: string, aspectRatio = 'auto') => expression(file, (node) => ts.isVariableDeclaration(node) && node.name.getText(file) === name ? node.initializer : undefined,
    { aspectRatio, update: (patch: any) => patches.push(plain(patch)) });
  const importedRatio = (apiModel: string, aspectRatio?: string) => expression(file,
    node => ts.isVariableDeclaration(node) && node.name.getText(file) === 'aspectRatio' ? node.initializer : undefined,
    { modelDef: models.IMAGE_MODELS.find(m => m.id === 'moss-image'), d: { apiModel, aspectRatio } });
  assert.equal(importedRatio('comfyui-moss-portrait'), '3:4');
  assert.equal(importedRatio('comfyui-moss-portrait', '16:9'), '16:9');
  assert.equal(importedRatio('moss-image'), '9:16');
  closure('switchModel')('moss-image'); closure('switchApiModel')('moss-image'); closure('switchApiModel', '21:9')('moss-image');
  for (const patch of patches) assert.deepEqual(patch, { model: 'moss-image', apiModel: 'moss-image', imageBuiltinSource: 'seedance-nz', aspectRatio: patch === patches[2] ? '21:9' : '9:16', sizeLevel: '' });
  closure('switchApiModel', '21:9')('moss-image-jc');
  assert.deepEqual(patches.at(-1), { model: 'moss-image', apiModel: 'moss-image-jc', imageBuiltinSource: 'seedance-nz', aspectRatio: '3:4', sizeLevel: '1k' });
  closure('switchApiModel', '21:9')('comfyui-moss-krea2');
  assert.deepEqual(patches.at(-1), { model: 'moss-image', apiModel: 'comfyui-moss-krea2', imageBuiltinSource: 'seedance-nz', aspectRatio: '3:4', sizeLevel: '1k' });
  closure('switchApiModel', '21:9')('comfyui-moss-portrait');
  assert.deepEqual(patches.at(-1), { model: 'moss-image', apiModel: 'comfyui-moss-portrait', imageBuiltinSource: 'seedance-nz', aspectRatio: '3:4', sizeLevel: '' });
  closure('switchModel')('comfyui-wonder-3.5');
  assert.deepEqual(patches.at(-1), { model: 'comfyui-wonder-3.5', apiModel: 'comfyui-wonder-3.5', imageBuiltinSource: 'seedance-nz' });
  const tab = (budget: boolean) => expression(file, (node) => ts.isCallExpression(node) && node.arguments[0]?.getText(file).includes('m.id !== MOSS_IMAGE_MODEL') ? node.arguments[0] : undefined,
    { isZhenzhenBudgetPlatformSelected: budget });
  assert.equal(tab(false)({ id: 'moss-image' }), false); assert.equal(tab(true)({ id: 'moss-image' }), true);
});

test('Moss ratio and JC resolution handlers capture consecutive values before event clear/replay', () => {
  const file = source('MossImageControls');
  for (const [field, values] of [['aspectRatio', MOSS_IMAGE_CONTRACT.ratios], ['sizeLevel', MOSS_IMAGE_CONTRACT.jc.resolutions]] as const) {
    const patches: any[] = [];
    const handler = expression(file, (node) => ts.isJsxAttribute(node) && node.name.getText(file) === 'onChange'
      && node.initializer && ts.isJsxExpression(node.initializer)
      && node.initializer.getText(file).includes(field) ? node.initializer.expression : undefined,
      { update: (patch: any) => patches.push(plain(patch)) });
    for (const value of values) {
      const event: any = { currentTarget: { value } }; handler(event); event.currentTarget = null;
    }
    assert.deepEqual(patches, values.map(value => ({ [field]: value })));
    assert.deepEqual({ keep: 'new', ...patches.at(-1) }, { keep: 'new', [field]: values.at(-1) });
  }
});

test('production Moss collector exposes overflow before upload instead of truncating', () => {
  const file = source('ImageNode'), orderedImages = [{ url: 'same' }, { url: 'same' }];
  const collect = expression(file, (node) => ts.isVariableDeclaration(node) && node.name.getText(file) === 'collectUpstream' ? node.initializer : undefined,
    { orderedImages, orderedTexts: [], rejectExcessReferences: true, isMossImage: true, isMaiImage: false, isFluxImage: false, isZhenzhenNb21: false, maxRefs: 1, getEdges: null, getNodes: null });
  assert.deepEqual(plain(collect()).images, ['same', 'same']);
});

test('ImageNode actual Moss submit expression uses no inherited model-specific fields', () => {
  const file = source('ImageNode');
  for (const providerRefs of [[], ['reference']]) {
    const request = expression(file, (node) => ts.isCallExpression(node) && node.expression.getText(file) === 'submitSeedreamNz'
      && node.arguments[0]?.getText(file).includes('buildMossImageRequest') ? node.arguments[0] : undefined,
      { isMaiImage: false, isMossImage: true, finalPrompt: 'Blue teapot', providerRefs, effectiveAspectRatio: '16:9' });
    assert.deepEqual(plain(request), buildMossImageRequest('Blue teapot', providerRefs, '16:9'));
  }
  const jc = expression(file, (node) => ts.isCallExpression(node) && node.expression.getText(file) === 'submitSeedreamNz'
    && node.arguments[0]?.getText(file).includes('buildMossJcRequest') ? node.arguments[0] : undefined,
    { apiModel: 'moss-image-jc', isMaiImage: false, isMossImage: true, finalPrompt: 'Blue teapot', providerRefs: [], effectiveAspectRatio: '3:2', effectiveSizeLevel: '2k' });
  assert.deepEqual(plain(jc), buildMossJcRequest('Blue teapot', [], '3:2', '2k'));
  const krea = expression(file, (node) => ts.isCallExpression(node) && node.expression.getText(file) === 'submitSeedreamNz'
    && node.arguments[0]?.getText(file).includes('buildMossJcRequest') ? node.arguments[0] : undefined,
    { apiModel: 'comfyui-moss-krea2', isMaiImage: false, isMossImage: true, finalPrompt: 'Watercolor', providerRefs: [], effectiveAspectRatio: '3:4', effectiveSizeLevel: '4k' });
  assert.deepEqual(plain(krea), {model:'comfyui-moss-krea2',prompt:'Watercolor',ratio:'3:4',resolution:'4k'});
  const portrait = expression(file, (node) => ts.isCallExpression(node) && node.expression.getText(file) === 'submitSeedreamNz'
    && node.arguments[0]?.getText(file).includes('buildMossPortraitRequest') ? node.arguments[0] : undefined,
    { apiModel: 'comfyui-moss-portrait', isMaiImage: false, isMossImage: true, finalPrompt: 'Studio', providerRefs: [], effectiveAspectRatio: '3:4', effectiveSizeLevel: '2k' });
  assert.deepEqual(plain(portrait), buildMossPortraitRequest('Studio', [], '3:4'));
});

test('Moss bilingual panel has exactly eight options and only ratio, themed/narrow-safe controls', async () => {
  for (const locale of ['zh-CN', 'en-US']) {
    await i18n.changeLanguage(locale);
    const html = renderToStaticMarkup(React.createElement(MossImageControls, { ratio: '9:16', update() {} }));
    assert.equal((html.match(/<select/g) || []).length, 1); assert.equal((html.match(/<option/g) || []).length, 8);
    assert.match(html, /selected=""[^>]*>9:16/); assert.match(html, /nodrag nowheel/);
    assert.match(html, /min-w-0/); assert.match(html, /var\(--t8-bg-panel\)/);
    assert.doesNotMatch(html, /type="number"|nodes:generation\./);
    assert.notEqual(i18n.t('nodes:generation.moss.description'), 'nodes:generation.moss.description');
    const jcHtml = renderToStaticMarkup(React.createElement(MossImageControls, { ratio: '3:4', resolution: '2k', update() {} }));
    assert.equal((jcHtml.match(/<select/g) || []).length, 2); assert.equal((jcHtml.match(/<option/g) || []).length, 11);
    assert.match(jcHtml, /selected=""[^>]*>2K/);
    assert.doesNotMatch(jcHtml, /nodes:generation\./);
  }
  await i18n.changeLanguage('zh-CN');
});
