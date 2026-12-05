import {
  amountInWords,
  calculateTotals,
  DOCUMENT_LABELS,
  escapeHtml,
  formatDate,
  formatMoney,
  formatNumber,
  multiline,
} from './utils.js';

function detailRow(label, value, placeholder = false) {
  return `<div class="doc-detail-row">
    <dt>${escapeHtml(label)}</dt>
    <dd class="${placeholder ? 'is-placeholder' : ''}">${value || '—'}</dd>
  </div>`;
}

function documentDetails(document) {
  const label = DOCUMENT_LABELS[document.type];
  const rows = [
    [`${label} number`, escapeHtml(document.number)],
    ['Date of issue', formatDate(document.issueDate)],
  ];
  if (document.type === 'quotation') {
    rows.push(['Valid until', formatDate(document.validUntil)]);
    if (document.sessionDate) rows.push(['Session / delivery', escapeHtml(document.sessionDate)]);
  }
  if (document.type === 'invoice') rows.push(['Payment due', formatDate(document.dueDate)]);
  if (document.type === 'receipt') {
    rows.push(['Payment date', formatDate(document.paymentDate)]);
    rows.push(['Payment method', escapeHtml(document.paymentMethod)]);
  }
  if (document.paymentReference) {
    rows.push([
      document.type === 'receipt' ? 'Reference' : 'Client / quote reference',
      escapeHtml(document.paymentReference),
    ]);
  }
  rows.push(['Currency', `${escapeHtml(document.currency)} · All amounts in ${escapeHtml(document.currency)}`]);
  return rows.map(([label, value]) => detailRow(label, value)).join('');
}

function clientDetails(client) {
  const contactLine = [client.email, client.phone].filter(Boolean).map(escapeHtml).join(' · ');
  return [
    detailRow('School / organisation', escapeHtml(client.name)),
    client.contact ? detailRow('Contact person', escapeHtml(client.contact)) : '',
    contactLine ? detailRow('Email / phone', contactLine) : '',
    client.address ? detailRow('Address', multiline(client.address)) : '',
  ].join('');
}

function lineItems(document) {
  return document.items.map((item) => {
    const amount = item.quantity * item.unitPrice;
    const isIncluded = Number(item.unitPrice) === 0
      && Boolean(String(item.description).trim() || String(item.note).trim());
    return `<tr class="doc-item-row">
      <td class="doc-item-name">
        <span>${escapeHtml(item.description) || 'Untitled item'}</span>
        ${item.note ? `<small>${multiline(item.note)}</small>` : ''}
      </td>
      <td class="doc-number">${formatNumber(item.quantity)}</td>
      <td class="doc-unit">${escapeHtml(item.unit) || '—'}</td>
      <td class="doc-rate">${isIncluded ? 'No extra charge' : formatMoney(item.unitPrice, document.currency)}</td>
      <td class="doc-amount">${isIncluded ? 'Included' : formatMoney(amount, document.currency)}</td>
    </tr>`;
  }).join('');
}

function totalsBlock(document, totals) {
  const rows = [
    `<div class="doc-total-row"><span>Subtotal</span><span>${formatMoney(totals.subtotal, document.currency)}</span></div>`,
  ];
  if (totals.discount > 0) {
    const discountLabel = document.discountType === 'percentage'
      ? `Discount (${formatNumber(document.discountValue)}%)`
      : 'Discount';
    rows.push(`<div class="doc-total-row"><span>${discountLabel}</span><span>−${formatMoney(totals.discount, document.currency)}</span></div>`);
  }
  if (totals.tax > 0 || Number(document.taxRate) > 0) {
    rows.push(`<div class="doc-total-row"><span>Tax (${formatNumber(document.taxRate)}%)</span><span>${formatMoney(totals.tax, document.currency)}</span></div>`);
  }
  rows.push(`<div class="doc-total-row doc-grand-total"><span>Total</span><span>${formatMoney(totals.total, document.currency)}</span></div>`);
  if (document.type === 'receipt') {
    rows.push(`<div class="doc-total-row"><span>Amount received</span><span>${formatMoney(totals.received, document.currency)}</span></div>`);
    rows.push(`<div class="doc-total-row doc-balance"><span>Balance due</span><span>${formatMoney(Math.max(0, totals.balance), document.currency)}</span></div>`);
  }
  return `<div class="doc-totals">${rows.join('')}</div>`;
}

function paymentDetails(document) {
  const payment = document.payment;
  const value = (text) => text
    ? escapeHtml(text)
    : '<span class="doc-placeholder">[to be completed]</span>';
  return [
    detailRow('Account name', value(payment.accountName)),
    detailRow('Bank and branch', value(payment.bank)),
    detailRow('Account number', value(payment.accountNumber)),
    detailRow('SWIFT / bank code', value(payment.swift)),
  ].join('');
}

function receiptPayment(document, totals) {
  return `<div class="doc-receipt-payment">
    <div class="doc-received-amount">
      <span>Amount received</span>
      <strong>${formatMoney(totals.received, document.currency)}</strong>
      <p>${escapeHtml(amountInWords(totals.received, document.currency))}</p>
    </div>
    <dl class="doc-detail-table">
      ${detailRow('Payment method', escapeHtml(document.paymentMethod))}
      ${detailRow('Payment date', formatDate(document.paymentDate))}
      ${document.paymentReference ? detailRow('Reference', escapeHtml(document.paymentReference)) : ''}
    </dl>
  </div>`;
}

export function renderDocument(document, company) {
  const totals = calculateTotals(document);
  const label = DOCUMENT_LABELS[document.type];
  const accent = company.accent || '#f58331';
  let section = 0;
  const heading = (title) => {
    section += 1;
    return `<h2 class="doc-section-title"><span>${String(section).padStart(2, '0')}</span>${escapeHtml(title)}</h2>`;
  };
  const clientName = document.client.name || 'Client / organisation';
  const status = totals.received <= 0 ? 'Unpaid' : totals.balance <= 0 ? 'Paid' : 'Partial';
  const year = document.issueDate?.slice(0, 4) || new Date().getFullYear();

  return `<article class="document-content doc-type-${document.type}" style="--doc-accent:${escapeHtml(accent)}">
    <header class="doc-header">
      ${company.logo ? `<img class="doc-logo" src="${escapeHtml(company.logo)}" alt="${escapeHtml(company.name)} logo" />` : ''}
      <div class="doc-heading-row">
        <div>
          <h1>${escapeHtml(document.title) || `${label}`}</h1>
          <p class="doc-subtitle"><strong>${label}</strong><span> · </span>Prepared for ${escapeHtml(clientName)}<span> · </span>${formatDate(document.issueDate)}</p>
        </div>
        ${document.type === 'receipt' ? `<div class="doc-status-stamp ${status === 'Paid' ? 'is-paid' : ''}">${status}</div>` : ''}
      </div>
    </header>

    <section class="doc-section">
      ${heading(`${label} details`)}
      <dl class="doc-detail-table doc-detail-lined">${documentDetails(document)}</dl>
    </section>

    <section class="doc-section">
      ${heading('Client')}
      <dl class="doc-detail-table doc-client-table">${clientDetails(document.client)}</dl>
    </section>

    ${document.details ? `<section class="doc-section">
      ${heading(document.type === 'quotation' ? 'Programme' : 'Description')}
      <p class="doc-body-copy">${multiline(document.details)}</p>
    </section>` : ''}

    <section class="doc-section doc-pricing-section">
      ${heading('Pricing')}
      <table class="doc-pricing-table">
        <thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Fee</th></tr></thead>
        <tbody>${lineItems(document)}</tbody>
      </table>
      ${totalsBlock(document, totals)}
      ${document.notes ? `<p class="doc-note">${multiline(document.notes)}</p>` : ''}
    </section>

    <section class="doc-section doc-payment-section">
      ${heading(document.type === 'receipt' ? 'Payment received' : 'Payment')}
      ${document.type === 'receipt'
        ? receiptPayment(document, totals)
        : `<p class="doc-body-copy">Payment is made in ${escapeHtml(document.currency)}, by bank transfer to the account below.</p><dl class="doc-detail-table doc-detail-lined">${paymentDetails(document)}</dl>`}
    </section>

    <section class="doc-section doc-terms-section">
      ${heading('Terms')}
      <div class="doc-terms-list">${multiline(document.terms)}</div>
    </section>

    <footer class="document-footer">
      <div>
        <h3>${escapeHtml(company.name)} <span>Contact Info</span></h3>
        ${company.address ? `<p>${multiline(company.address)}</p>` : ''}
        ${company.email ? `<p><b>Email:</b> ${escapeHtml(company.email)}</p>` : ''}
        ${company.phone ? `<p><b>Phone:</b> ${escapeHtml(company.phone)}</p>` : ''}
        ${company.website ? `<p><b>Web:</b> ${escapeHtml(company.website)}</p>` : ''}
      </div>
      <p class="doc-footer-ref">© ${year} ${escapeHtml(company.name)} · ${escapeHtml(document.number)}</p>
    </footer>
  </article>`;
}
