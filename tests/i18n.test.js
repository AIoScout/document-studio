import test from 'node:test';
import assert from 'node:assert/strict';
import { translate, translations } from '../src/lib/i18n.js';

test('Chinese and English dictionaries contain the same keys', () => {
  assert.deepEqual(Object.keys(translations.zh).sort(), Object.keys(translations.en).sort());
  for (const language of ['zh', 'en']) {
    for (const value of Object.values(translations[language])) {
      assert.equal(typeof value, 'string');
      assert.ok(value.length > 0);
    }
  }
});

test('translation interpolates interface values', () => {
  assert.equal(translate('zh', 'editDocument', { type: '报价单' }), '编辑报价单');
  assert.equal(translate('en', 'unitPrice', { currency: 'HKD' }), 'Unit price (HKD)');
  assert.equal(translate('en', 'copyAs', { type: 'invoice' }), 'Copy as invoice');
});

test('unknown keys remain visible for troubleshooting', () => {
  assert.equal(translate('en', 'missingKey'), 'missingKey');
});
