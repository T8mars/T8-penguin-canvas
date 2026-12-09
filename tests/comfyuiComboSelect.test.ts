import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n/index.ts';
import { ComfyuiComboSelect, ComfyuiComboStatus } from '../src/components/nodes/ComfyuiComboSelect.tsx';

test('the production select displays the live label without changing the stored value', async () => {
  await i18n.changeLanguage('en-US');
  let writes = 0;
  const props = {
    classType: 'ResolutionSelector', fieldName: 'aspect_ratio', value: '16:9',
    options: ['1:1 (Square)', '16:9 (Widescreen)'], className: 'nodrag nowheel',
    onChange: () => { writes++; },
  };
  const upgraded = renderToStaticMarkup(createElement(ComfyuiComboSelect, props));
  assert.match(upgraded, /<option value="1" selected="">16:9 \(Widescreen\)<\/option>/);
  assert.doesNotMatch(upgraded, />16:9<\/option>/);
  assert.equal(writes, 0);
  const unknown = renderToStaticMarkup(createElement(ComfyuiComboSelect, { ...props, value: '16:10' }));
  assert.match(unknown, /<option disabled="" value="" selected="">Unavailable value: 16:10\. Choose another\.<\/option>/);
  const empty = renderToStaticMarkup(createElement(ComfyuiComboSelect, { ...props, options: [] }));
  assert.match(empty, /<select disabled=""/);
  assert.match(renderToStaticMarkup(createElement(ComfyuiComboStatus,
    { status: 'unavailable', refresh() {} })), /Live options are unavailable; showing saved values/);
  await i18n.changeLanguage('zh-CN');
  assert.match(renderToStaticMarkup(createElement(ComfyuiComboStatus,
    { status: 'ready', refresh() {} })), /参数已同步自目标 ComfyUI/);
});
