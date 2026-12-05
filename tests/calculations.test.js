import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amountInWords,
  calculateTotals,
  formatMoney,
  integerToWords,
} from '../src/lib/utils.js';
import {
  convertDocument,
  createDocument,
  DEFAULT_COMPANY,
} from '../src/lib/data.js';
import { renderDocument } from '../src/lib/document.js';

const company = { ...DEFAULT_COMPANY };

function populatedDocument(type = 'quotation') {
  const document = createDocument(type);
  document.title = 'Sample project';
  document.client.name = 'Example Client';
  document.items = [{
    id: 'example-item',
    description: 'Example service',
    note: '',
    quantity: 2,
    unit: 'item',
    unitPrice: 100,
  }];
  return document;
}

test('default documents and company contact fields start blank', () => {
  for (const type of ['quotation', 'invoice', 'receipt']) {
    const document = createDocument(type);
    assert.equal(document.title, '');
    assert.equal(document.details, '');
    assert.equal(document.client.name, '');
    assert.equal(document.client.contact, '');
    assert.equal(document.client.email, '');
    assert.equal(calculateTotals(document).total, 0);
    assert.equal(document.amountReceived, 0);
  }
  assert.equal(DEFAULT_COMPANY.email, '');
  assert.equal(DEFAULT_COMPANY.phone, '');
});

test('canonical brand color and logo are the defaults', () => {
  assert.equal(DEFAULT_COMPANY.accent, '#f58331');
  assert.equal(DEFAULT_COMPANY.logo, './assets/logo.svg');
});

test('percentage discount applies before tax', () => {
  const document = populatedDocument('invoice');
  document.discountType = 'percentage';
  document.discountValue = 10;
  document.taxRate = 6;
  const totals = calculateTotals(document);
  assert.equal(totals.subtotal, 200);
  assert.equal(totals.discount, 20);
  assert.equal(totals.taxable, 180);
  assert.equal(totals.tax, 10.8);
  assert.equal(totals.total, 190.8);
});

test('fixed discount cannot exceed subtotal', () => {
  const document = populatedDocument('invoice');
  document.discountType = 'fixed';
  document.discountValue = 500;
  const totals = calculateTotals(document);
  assert.equal(totals.discount, 200);
  assert.equal(totals.total, 0);
});

test('receipt calculates received amount and balance', () => {
  const document = populatedDocument('receipt');
  document.amountReceived = 50;
  const totals = calculateTotals(document);
  assert.equal(totals.received, 50);
  assert.equal(totals.balance, 150);
});

test('conversion preserves line items and fills receipt total', () => {
  const invoice = populatedDocument('invoice');
  invoice.taxRate = 6;
  invoice.discountValue = 10;
  const receipt = convertDocument(invoice, 'receipt');
  assert.deepEqual(receipt.items, invoice.items);
  assert.equal(receipt.client.name, invoice.client.name);
  assert.equal(receipt.amountReceived, 190.8);
  assert.equal(receipt.paymentReference, invoice.number);
  assert.notEqual(receipt.number, invoice.number);
});

test('money and amount-in-words formatting', () => {
  assert.equal(formatMoney(1234.5, 'HKD'), 'HK$1,234.50');
  assert.equal(integerToWords(2026), 'two thousand twenty six');
  assert.equal(amountInWords(200, 'HKD'), 'Two hundred Hong Kong dollars only');
  assert.equal(amountInWords(25.5, 'USD'), 'Twenty five US dollars and fifty cents only');
});

test('document rendering includes totals and escapes user HTML', () => {
  const document = populatedDocument('quotation');
  document.title = '<img src=x onerror=alert(1)>';
  const html = renderDocument(document, company);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /HK\$200\.00/);
  assert.match(html, /Quotation details/);
});

test('receipt rendering marks a fully paid document', () => {
  const document = populatedDocument('receipt');
  document.amountReceived = 200;
  const html = renderDocument(document, company);
  assert.match(html, /doc-status-stamp is-paid/);
  assert.match(html, /Two hundred Hong Kong dollars only/);
  assert.match(html, /Payment received/);
});
