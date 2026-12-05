import { CURRENCIES, DOCUMENT_LABELS, calculateTotals, escapeHtml, formatMoney } from './utils.js';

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

function itemEditor(item, index, total, currency) {
  const isIncluded = Number(item.unitPrice) === 0
    && Boolean(String(item.description).trim() || String(item.note).trim());
  return `<div class="item-editor" data-item-id="${item.id}">
    <div class="item-editor-top">
      <span>项目 ${index + 1}</span>
      <div class="item-actions">
        <button type="button" class="icon-button" data-action="move-item" data-direction="-1" title="上移" aria-label="上移项目 ${index + 1}" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="icon-button" data-action="move-item" data-direction="1" title="下移" aria-label="下移项目 ${index + 1}" ${index === total - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="icon-button remove-item" data-action="remove-item" title="删除" aria-label="删除项目 ${index + 1}" ${total === 1 ? 'disabled' : ''}>×</button>
      </div>
    </div>
    <div class="item-main-fields">
      ${field('项目名称', 'description', item.description, { placeholder: '例如：Teacher training workshop' })}
      ${field('补充说明（可选）', 'note', item.note, { placeholder: '交付内容、时长或其他说明' })}
    </div>
    <div class="item-number-fields">
      ${field('数量', 'quantity', item.quantity, { type: 'number', min: 0, step: '0.01' })}
      ${field('单位', 'unit', item.unit, { placeholder: 'hour' })}
      ${field(`单价（${currency}）`, 'unitPrice', item.unitPrice, { type: 'number', min: 0, step: '0.01' })}
    </div>
    <div class="item-line-total">${isIncluded ? 'Included' : formatMoney(item.quantity * item.unitPrice, currency)}</div>
  </div>`;
}

export function renderCalculation(document) {
  const totals = calculateTotals(document);
  return `<div><span>小计</span><span>${formatMoney(totals.subtotal, document.currency)}</span></div>
    ${totals.discount ? `<div><span>折扣</span><span>−${formatMoney(totals.discount, document.currency)}</span></div>` : ''}
    ${Number(document.taxRate) ? `<div><span>税项</span><span>${formatMoney(totals.tax, document.currency)}</span></div>` : ''}
    <div class="calculation-total"><span>合计</span><strong>${formatMoney(totals.total, document.currency)}</strong></div>
    ${document.type === 'receipt' ? `<div><span>未收余额</span><span>${formatMoney(Math.max(0, totals.balance), document.currency)}</span></div>` : ''}`;
}

export function renderForm(document) {
  const label = DOCUMENT_LABELS[document.type];
  const nextType = document.type === 'quotation' ? 'invoice' : document.type === 'invoice' ? 'receipt' : 'quotation';
  const nextLabel = DOCUMENT_LABELS[nextType];

  const typeSpecific = document.type === 'quotation'
    ? `${field('有效期至', 'validUntil', document.validUntil, { type: 'date', half: true })}
       ${field('Session / delivery（可选）', 'sessionDate', document.sessionDate, { placeholder: '例如：09:00–12:00, 18 December 2026' })}`
    : document.type === 'invoice'
      ? `${field('付款期限', 'dueDate', document.dueDate, { type: 'date', half: true })}
         ${field('报价单 / PO 编号（可选）', 'paymentReference', document.paymentReference, { half: true })}`
      : `${field('收款日期', 'paymentDate', document.paymentDate, { type: 'date', half: true })}
         ${field('收款参考编号（可选）', 'paymentReference', document.paymentReference, { half: true, placeholder: 'Invoice / transaction reference' })}`;

  const info = `<div class="form-grid">
    ${field('单据标题', 'title', document.title, { placeholder: '项目或服务名称' })}
    ${field('单据编号', 'number', document.number, { half: true })}
    ${field('签发日期', 'issueDate', document.issueDate, { type: 'date', half: true })}
    ${typeSpecific}
    ${select('货币', 'currency', document.currency, CURRENCIES.map((currency) => [currency, currency]), { half: true })}
  </div>`;

  const client = `<div class="form-grid">
    ${field('学校 / 机构名称', 'client.name', document.client.name)}
    ${field('联系人', 'client.contact', document.client.contact, { half: true })}
    ${field('联系电话', 'client.phone', document.client.phone, { half: true })}
    ${field('电子邮箱', 'client.email', document.client.email, { type: 'email', half: true })}
    ${field('地址', 'client.address', document.client.address, { half: true })}
  </div>`;

  const pricing = `<div class="form-grid">
    ${textarea('项目 / 服务说明', 'details', document.details, { rows: 3 })}
  </div>
  <div class="items-heading"><span>费用明细</span><span>${document.items.length} 项</span></div>
  <div class="items-list">${document.items.map((item, index) => itemEditor(item, index, document.items.length, document.currency)).join('')}</div>
  <button type="button" class="add-item-button" data-action="add-item"><span>＋</span>添加费用项目</button>
  <div class="adjustments-grid">
    ${select('折扣方式', 'discountType', document.discountType, [['percentage', '百分比（%）'], ['fixed', `固定金额（${document.currency}）`]], { half: true })}
    ${field('折扣', 'discountValue', document.discountValue, { type: 'number', min: 0, step: '0.01', half: true })}
    ${field('税率（%）', 'taxRate', document.taxRate, { type: 'number', min: 0, step: '0.01', half: true })}
    ${document.type === 'receipt' ? field('已收金额', 'amountReceived', document.amountReceived, { type: 'number', min: 0, step: '0.01', half: true }) : ''}
  </div>
  ${document.type === 'receipt' ? '<button type="button" class="text-button fill-total-button" data-action="fill-total">将已收金额设为合计</button>' : ''}
  <div id="editor-calculation" class="editor-calculation">${renderCalculation(document)}</div>`;

  const payment = document.type === 'receipt'
    ? `<div class="form-grid">
        ${select('收款方式', 'paymentMethod', document.paymentMethod, [
          ['Bank transfer', 'Bank transfer / 银行转账'],
          ['FPS', 'FPS / 转数快'],
          ['Cash', 'Cash / 现金'],
          ['Cheque', 'Cheque / 支票'],
          ['Credit card', 'Credit card / 信用卡'],
          ['Other', 'Other / 其他'],
        ], { half: true })}
      </div>`
    : `<div class="form-grid">
        ${field('账户名称', 'payment.accountName', document.payment.accountName, { half: true })}
        ${field('银行及分行', 'payment.bank', document.payment.bank, { half: true })}
        ${field('账户号码', 'payment.accountNumber', document.payment.accountNumber, { half: true })}
        ${field('SWIFT / 银行代码', 'payment.swift', document.payment.swift, { half: true })}
      </div>`;

  const notes = `<div class="form-grid">
    ${textarea('价格备注（可选）', 'notes', document.notes, { rows: 2, placeholder: '例如：汇率说明、价格包含或不包含的内容' })}
    ${textarea('条款', 'terms', document.terms, { rows: 5, placeholder: '每行一条条款' })}
  </div>`;

  return `<div class="editor-title-row">
      <div><span class="eyebrow">${label} editor</span><h1>编辑${label === 'Quotation' ? '报价单' : label === 'Invoice' ? '发票' : '收据'}</h1></div>
      <button type="button" class="convert-button" data-action="convert" data-target="${nextType}">复制为${nextLabel}<span>→</span></button>
    </div>
    ${section(1, '单据信息', '编号、日期和货币', info)}
    ${section(2, '客户资料', '学校、机构和联系方式', client)}
    ${section(3, '项目与费用', '明细、折扣和税项', pricing)}
    ${section(4, document.type === 'receipt' ? '收款方式' : '付款账户', document.type === 'receipt' ? '确认实际收款方式' : '显示在单据上的银行资料', payment, false)}
    ${section(5, '备注与条款', '补充价格说明和交易条件', notes, false)}
    <div class="editor-bottom-actions">
      <button type="button" class="text-button danger-text" data-action="reset">重置当前单据</button>
      <span>所有修改自动保存在本机</span>
    </div>`;
}
