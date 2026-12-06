import { CURRENCIES, DOCUMENT_LABELS, calculateTotals, escapeHtml, formatMoney } from './utils.js';
import { translate } from './i18n.js';

function field(label, path, value, options = {}) {
  const {
    type = 'text', placeholder = '', half = false, min, max, step, hint = '',
  } = options;
  return `<label class="form-field ${half ? 'field-half' : ''}">
    <span>${escapeHtml(label)}</span>
    <input type="${type}" data-path="${path}" value="${escapeHtml(value ?? '')}" placeholder="${escapeHtml(placeholder)}"
      ${min !== undefined ? `min="${min}"` : ''} ${max !== undefined ? `max="${max}"` : ''} ${step !== undefined ? `step="${step}"` : ''} />
    ${hint ? `<small>${escapeHtml(hint)}</small>` : ''}
  </label>`;
}

function textarea(label, path, value, options = {}) {
  return `<label class="form-field ${options.half ? 'field-half' : ''}">
    <span>${escapeHtml(label)}</span>
    <textarea data-path="${path}" rows="${options.rows ?? 3}" placeholder="${escapeHtml(options.placeholder ?? '')}">${escapeHtml(value ?? '')}</textarea>
  </label>`;
}

function select(label, path, value, choices, options = {}) {
  return `<label class="form-field ${options.half ? 'field-half' : ''}">
    <span>${escapeHtml(label)}</span>
    <select data-path="${path}">${choices.map(([choice, text]) => `<option value="${escapeHtml(choice)}" ${choice === value ? 'selected' : ''}>${escapeHtml(text)}</option>`).join('')}</select>
  </label>`;
}

function section(index, title, subtitle, content, open = true) {
  return `<details class="form-section" ${open ? 'open' : ''}>
    <summary>
      <span class="form-section-number">${String(index).padStart(2, '0')}</span>
      <span class="form-section-heading">${title}<small>${subtitle}</small></span>
      <span class="summary-chevron" aria-hidden="true">⌄</span>
    </summary>
    <div class="form-section-body">${content}</div>
  </details>`;
}

function itemEditor(item, index, total, currency, t) {
  const isIncluded = Number(item.unitPrice) === 0
    && Boolean(String(item.description).trim() || String(item.note).trim());
  const itemNumber = index + 1;
  return `<div class="item-editor" data-item-id="${item.id}">
    <div class="item-editor-top">
      <span>${t('item')} ${itemNumber}</span>
      <div class="item-actions">
        <button type="button" class="icon-button" data-action="move-item" data-direction="-1" title="${t('moveUp')}" aria-label="${t('moveItemUp', { index: itemNumber })}" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="icon-button" data-action="move-item" data-direction="1" title="${t('moveDown')}" aria-label="${t('moveItemDown', { index: itemNumber })}" ${index === total - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="icon-button remove-item" data-action="remove-item" title="${t('delete')}" aria-label="${t('deleteItem', { index: itemNumber })}" ${total === 1 ? 'disabled' : ''}>×</button>
      </div>
    </div>
    <div class="item-main-fields">
      ${field(t('itemName'), 'description', item.description, { placeholder: t('itemNamePlaceholder') })}
      ${field(t('itemNote'), 'note', item.note, { placeholder: t('itemNotePlaceholder') })}
    </div>
    <div class="item-number-fields">
      ${field(t('quantity'), 'quantity', item.quantity, { type: 'number', min: 0, step: '0.01' })}
      ${field(t('unit'), 'unit', item.unit, { placeholder: 'item' })}
      ${field(t('unitPrice', { currency }), 'unitPrice', item.unitPrice, { type: 'number', min: 0, step: '0.01' })}
    </div>
    <div class="item-line-total">${isIncluded ? t('included') : formatMoney(item.quantity * item.unitPrice, currency)}</div>
  </div>`;
}

export function renderCalculation(document, language = 'zh') {
  const t = (key, variables) => translate(language, key, variables);
  const totals = calculateTotals(document);
  return `<div><span>${t('subtotal')}</span><span>${formatMoney(totals.subtotal, document.currency)}</span></div>
    ${totals.discount ? `<div><span>${t('discount')}</span><span>−${formatMoney(totals.discount, document.currency)}</span></div>` : ''}
    ${Number(document.taxRate) ? `<div><span>${t('tax')}</span><span>${formatMoney(totals.tax, document.currency)}</span></div>` : ''}
    <div class="calculation-total"><span>${t('total')}</span><strong>${formatMoney(totals.total, document.currency)}</strong></div>
    ${document.type === 'receipt' ? `<div><span>${t('balance')}</span><span>${formatMoney(Math.max(0, totals.balance), document.currency)}</span></div>` : ''}`;
}

export function renderForm(document, language = 'zh') {
  const t = (key, variables) => translate(language, key, variables);
  const englishLabel = DOCUMENT_LABELS[document.type];
  const nextType = document.type === 'quotation' ? 'invoice' : document.type === 'invoice' ? 'receipt' : 'quotation';

  const typeSpecific = document.type === 'quotation'
    ? `${field(t('validUntil'), 'validUntil', document.validUntil, { type: 'date', half: true })}
       ${field(t('sessionOptional'), 'sessionDate', document.sessionDate, { placeholder: t('sessionPlaceholder') })}`
    : document.type === 'invoice'
      ? `${field(t('dueDate'), 'dueDate', document.dueDate, { type: 'date', half: true })}
         ${field(t('poOptional'), 'paymentReference', document.paymentReference, { half: true })}`
      : `${field(t('paymentDate'), 'paymentDate', document.paymentDate, { type: 'date', half: true })}
         ${field(t('receiptRefOptional'), 'paymentReference', document.paymentReference, { half: true, placeholder: t('receiptRefPlaceholder') })}`;

  const info = `<div class="form-grid">
    ${field(t('documentTitle'), 'title', document.title, { placeholder: t('titlePlaceholder') })}
    ${field(t('documentNumber'), 'number', document.number, { half: true })}
    ${field(t('issueDate'), 'issueDate', document.issueDate, { type: 'date', half: true })}
    ${typeSpecific}
    ${select(t('currency'), 'currency', document.currency, CURRENCIES.map((currency) => [currency, currency]), { half: true })}
  </div>`;

  const client = `<div class="form-grid">
    ${field(t('clientName'), 'client.name', document.client.name)}
    ${field(t('contactPerson'), 'client.contact', document.client.contact, { half: true })}
    ${field(t('clientPhone'), 'client.phone', document.client.phone, { half: true })}
    ${field(t('clientEmail'), 'client.email', document.client.email, { type: 'email', half: true })}
    ${field(t('clientAddress'), 'client.address', document.client.address, { half: true })}
  </div>`;

  const pricing = `<div class="form-grid">
    ${textarea(t('projectDetails'), 'details', document.details, { rows: 3 })}
  </div>
  <div class="items-heading"><span>${t('lineItems')}</span><span>${t('itemCount', { count: document.items.length })}</span></div>
  <div class="items-list">${document.items.map((item, index) => itemEditor(item, index, document.items.length, document.currency, t)).join('')}</div>
  <button type="button" class="add-item-button" data-action="add-item"><span>＋</span>${t('addItem')}</button>
  <div class="adjustments-grid">
    ${select(t('discountType'), 'discountType', document.discountType, [['percentage', t('percentage')], ['fixed', t('fixedAmount', { currency: document.currency })]], { half: true })}
    ${field(t('discount'), 'discountValue', document.discountValue, { type: 'number', min: 0, step: '0.01', half: true })}
    ${field(t('taxRate'), 'taxRate', document.taxRate, { type: 'number', min: 0, step: '0.01', half: true })}
    ${document.type === 'receipt' ? field(t('amountReceived'), 'amountReceived', document.amountReceived, { type: 'number', min: 0, step: '0.01', half: true }) : ''}
  </div>
  ${document.type === 'receipt' ? `<button type="button" class="text-button fill-total-button" data-action="fill-total">${t('fillTotal')}</button>` : ''}
  <div id="editor-calculation" class="editor-calculation">${renderCalculation(document, language)}</div>`;

  const payment = document.type === 'receipt'
    ? `<div class="form-grid">
        ${select(t('paymentMethod'), 'paymentMethod', document.paymentMethod, [
          ['Bank transfer', t('bankTransfer')],
          ['FPS', t('fps')],
          ['Cash', t('cash')],
          ['Cheque', t('cheque')],
          ['Credit card', t('creditCard')],
          ['Other', t('other')],
        ], { half: true })}
      </div>`
    : `<div class="form-grid">
        ${field(t('accountName'), 'payment.accountName', document.payment.accountName, { half: true })}
        ${field(t('bankBranch'), 'payment.bank', document.payment.bank, { half: true })}
        ${field(t('accountNumber'), 'payment.accountNumber', document.payment.accountNumber, { half: true })}
        ${field(t('swift'), 'payment.swift', document.payment.swift, { half: true })}
      </div>`;

  const notes = `<div class="form-grid">
    ${textarea(t('priceNotes'), 'notes', document.notes, { rows: 2, placeholder: t('priceNotesPlaceholder') })}
    ${textarea(t('terms'), 'terms', document.terms, { rows: 5, placeholder: t('termsPlaceholder') })}
  </div>`;

  return `<div class="editor-title-row">
      <div><span class="eyebrow">${englishLabel} editor</span><h1>${t('editDocument', { type: t(document.type) })}</h1></div>
      <button type="button" class="convert-button" data-action="convert" data-target="${nextType}">${t('copyAs', { type: t(nextType) })}<span>→</span></button>
    </div>
    ${section(1, t('documentInfo'), t('documentInfoSubtitle'), info)}
    ${section(2, t('clientInfo'), t('clientSubtitle'), client)}
    ${section(3, t('pricing'), t('pricingSubtitle'), pricing)}
    ${section(4, document.type === 'receipt' ? t('paymentMethodSection') : t('paymentAccount'), document.type === 'receipt' ? t('paymentMethodSubtitle') : t('paymentAccountSubtitle'), payment, false)}
    ${section(5, t('notesTerms'), t('notesTermsSubtitle'), notes, false)}
    <div class="editor-bottom-actions">
      <button type="button" class="text-button danger-text" data-action="reset">${t('resetDocument')}</button>
      <span>${t('autoSaveNote')}</span>
    </div>`;
}
