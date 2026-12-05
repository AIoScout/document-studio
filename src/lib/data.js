import { addDays, calculateTotals, clone, CURRENCIES, todayISO, uid } from './utils.js';

export const STORAGE_KEY = 'aioscout-document-studio-v2';
const LEGACY_STORAGE_KEY = 'aioscout-document-studio-v1';

export const DEFAULT_COMPANY = {
  name: 'AIoScout Limited',
  email: '',
  phone: '',
  website: 'www.aioscout.io',
  address: '',
  logo: './assets/logo.svg',
  accent: '#f58331',
};

const PREFIXES = { quotation: 'QT', invoice: 'INV', receipt: 'RC' };

const DEFAULT_TERMS = {
  quotation: 'This quotation is valid for 30 days from the date of issue.\nPayment is made by bank transfer.\nPrices exclude applicable taxes.',
  invoice: 'Please quote the invoice number as the payment reference.\nPayment is due by the date shown above.',
  receipt: 'This receipt confirms payment received for the items listed above.\nPlease retain it for your records.',
};

export function documentNumber(type, date = todayISO()) {
  const year = date.slice(0, 4) || new Date().getFullYear();
  return `AIOSC-${PREFIXES[type]}-${year}-001`;
}

export function createDocument(type = 'quotation') {
  const issueDate = todayISO();
  return {
    type,
    title: '',
    number: documentNumber(type, issueDate),
    issueDate,
    validUntil: addDays(issueDate, 30),
    dueDate: addDays(issueDate, 14),
    paymentDate: issueDate,
    sessionDate: '',
    currency: 'HKD',
    client: {
      name: '',
      contact: '',
      email: '',
      phone: '',
      address: '',
    },
    details: '',
    items: [
      {
        id: uid(),
        description: '',
        note: '',
        quantity: 1,
        unit: 'item',
        unitPrice: 0,
      },
    ],
    discountType: 'percentage',
    discountValue: 0,
    taxRate: 0,
    amountReceived: 0,
    paymentMethod: 'Bank transfer',
    paymentReference: '',
    payment: {
      accountName: '',
      bank: '',
      accountNumber: '',
      swift: '',
    },
    notes: '',
    terms: DEFAULT_TERMS[type],
  };
}

export function createInitialState() {
  return {
    version: 2,
    activeType: 'quotation',
    company: clone(DEFAULT_COMPANY),
    documents: {
      quotation: createDocument('quotation'),
      invoice: createDocument('invoice'),
      receipt: createDocument('receipt'),
    },
  };
}

function mergeDocument(type, saved) {
  const base = createDocument(type);
  const merged = {
    ...base,
    ...(saved ?? {}),
    type,
    client: { ...base.client, ...(saved?.client ?? {}) },
    payment: { ...base.payment, ...(saved?.payment ?? {}) },
  };
  merged.currency = CURRENCIES.includes(merged.currency) ? merged.currency : base.currency;
  merged.discountType = ['percentage', 'fixed'].includes(merged.discountType) ? merged.discountType : base.discountType;
  merged.items = Array.isArray(saved?.items) && saved.items.length
    ? saved.items.map((item) => ({
        id: item.id || uid(),
        description: item.description ?? '',
        note: item.note ?? '',
        quantity: Number(item.quantity) || 0,
        unit: item.unit ?? '',
        unitPrice: Number(item.unitPrice) || 0,
      }))
    : base.items;
  return merged;
}

export function normaliseState(saved) {
  const base = createInitialState();
  if (!saved || typeof saved !== 'object') return base;
  const company = { ...base.company, ...(saved.company ?? {}) };
  if (company.accent === '#e5a13b') {
    company.accent = base.company.accent;
    if (!company.logo) company.logo = base.company.logo;
  }
  company.accent = /^#[0-9a-f]{6}$/i.test(company.accent) ? company.accent : base.company.accent;
  company.logo = typeof company.logo === 'string'
    && (company.logo.startsWith('data:image/') || company.logo === DEFAULT_COMPANY.logo)
    ? company.logo
    : '';
  return {
    version: 2,
    activeType: ['quotation', 'invoice', 'receipt'].includes(saved.activeType)
      ? saved.activeType
      : 'quotation',
    company,
    documents: {
      quotation: mergeDocument('quotation', saved.documents?.quotation),
      invoice: mergeDocument('invoice', saved.documents?.invoice),
      receipt: mergeDocument('receipt', saved.documents?.receipt),
    },
  };
}

export function loadState() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    return normaliseState(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function convertDocument(source, targetType) {
  const target = createDocument(targetType);
  const converted = {
    ...clone(source),
    type: targetType,
    number: documentNumber(targetType),
    issueDate: todayISO(),
    validUntil: target.validUntil,
    dueDate: target.dueDate,
    paymentDate: todayISO(),
    paymentReference: source.number,
    terms: target.terms,
  };
  if (targetType === 'receipt') {
    converted.amountReceived = calculateTotals(source).total;
  } else {
    converted.amountReceived = 0;
  }
  return converted;
}
