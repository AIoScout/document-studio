export const CURRENCIES = ['HKD', 'MYR', 'SGD', 'USD', 'CNY', 'EUR', 'GBP', 'AUD', 'JPY'];

export const DOCUMENT_LABELS = {
  quotation: 'Quotation',
  invoice: 'Invoice',
  receipt: 'Receipt',
};

export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function todayISO() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function roundMoney(value) {
  return Math.round((numberValue(value) + Number.EPSILON) * 100) / 100;
}

export function calculateTotals(document) {
  const subtotal = roundMoney(
    document.items.reduce(
      (sum, item) => sum + Math.max(0, numberValue(item.quantity)) * Math.max(0, numberValue(item.unitPrice)),
      0,
    ),
  );
  const discountInput = Math.max(0, numberValue(document.discountValue));
  const discount = roundMoney(
    document.discountType === 'percentage'
      ? subtotal * Math.min(discountInput, 100) / 100
      : Math.min(discountInput, subtotal),
  );
  const taxable = roundMoney(Math.max(0, subtotal - discount));
  const tax = roundMoney(taxable * Math.max(0, numberValue(document.taxRate)) / 100);
  const total = roundMoney(taxable + tax);
  const received = roundMoney(Math.max(0, numberValue(document.amountReceived)));
  const balance = roundMoney(total - received);
  return { subtotal, discount, taxable, tax, total, received, balance };
}

export function formatMoney(value, currency = 'HKD') {
  const fractionDigits = currency === 'JPY' ? 0 : 2;
  try {
    return new Intl.NumberFormat('en-HK', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(numberValue(value));
  } catch {
    return `${currency} ${numberValue(value).toFixed(fractionDigits)}`;
  }
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-HK', { maximumFractionDigits: 2 }).format(numberValue(value));
}

export function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function multiline(value = '') {
  return escapeHtml(value).replaceAll('\n', '<br />');
}

export function setAtPath(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((current, key) => current[key], object);
  target[last] = value;
}

const SMALL_NUMBERS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = [
  [1_000_000_000, 'billion'],
  [1_000_000, 'million'],
  [1_000, 'thousand'],
];

function belowThousand(number) {
  const words = [];
  if (number >= 100) {
    words.push(SMALL_NUMBERS[Math.floor(number / 100)], 'hundred');
    number %= 100;
  }
  if (number >= 20) {
    words.push(TENS[Math.floor(number / 10)]);
    if (number % 10) words.push(SMALL_NUMBERS[number % 10]);
  } else if (number > 0) {
    words.push(SMALL_NUMBERS[number]);
  }
  return words.join(' ');
}

export function integerToWords(value) {
  let number = Math.floor(Math.abs(numberValue(value)));
  if (number < 20) return SMALL_NUMBERS[number];
  if (number < 100) return belowThousand(number);
  const words = [];
  for (const [scale, label] of SCALES) {
    if (number >= scale) {
      words.push(belowThousand(Math.floor(number / scale)), label);
      number %= scale;
    }
  }
  if (number) words.push(belowThousand(number));
  return words.join(' ');
}

const CURRENCY_NAMES = {
  HKD: ['Hong Kong dollar', 'cent'],
  MYR: ['Malaysian ringgit', 'sen'],
  SGD: ['Singapore dollar', 'cent'],
  USD: ['US dollar', 'cent'],
  CNY: ['Chinese yuan', 'fen'],
  EUR: ['euro', 'cent'],
  GBP: ['pound sterling', 'penny'],
  AUD: ['Australian dollar', 'cent'],
  JPY: ['Japanese yen', ''],
};

function plural(word, amount) {
  if (amount === 1 || !word) return word;
  if (word === 'penny') return 'pence';
  if (word === 'Chinese yuan' || word === 'Japanese yen' || word === 'Malaysian ringgit') return word;
  return `${word}s`;
}

export function amountInWords(value, currency = 'HKD') {
  const amount = Math.abs(roundMoney(value));
  const whole = Math.floor(amount);
  const cents = Math.round((amount - whole) * 100);
  const [major, minor] = CURRENCY_NAMES[currency] ?? [currency, 'cent'];
  let result = `${integerToWords(whole)} ${plural(major, whole)}`;
  if (cents && minor) result += ` and ${integerToWords(cents)} ${plural(minor, cents)}`;
  return `${result.charAt(0).toUpperCase()}${result.slice(1)} only`;
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
