import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173';
const OUTPUT = '/tmp/aioscout-document-visual';
const PORT = 9223;
await mkdir(OUTPUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--no-first-run',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${OUTPUT}/smoke-profile-${Date.now()}`,
  'about:blank',
], { stdio: 'ignore' });

let socket;
const pending = new Map();
const errors = [];
let nextId = 1;

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) return;
    } catch { /* Chrome is still starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Chrome debugging endpoint did not start');
}

function connect(url) {
  return new Promise((resolve, reject) => {
    socket = new WebSocket(url);
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', reject);
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
      if (message.method === 'Runtime.exceptionThrown') {
        errors.push(message.params.exceptionDetails.text);
      }
    });
  });
}

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}

async function waitFor(expression) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await evaluate(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function setValue(selector, value) {
  await evaluate(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    if (!input) throw new Error('Missing input: ${selector}');
    input.value = ${JSON.stringify(String(value))};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
}

async function click(selector) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
}

async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(`${OUTPUT}/${name}.png`, Buffer.from(result.data, 'base64'));
}

try {
  await waitForServer();
  const target = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(APP_URL)}`, { method: 'PUT' }).then((response) => response.json());
  await connect(target.webSocketDebuggerUrl);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: APP_URL });
  await waitFor(`document.querySelector('.doc-header h1')?.textContent === 'Quotation'`);
  await waitFor(`document.querySelector('.doc-logo')?.naturalWidth > 0`);
  assert.equal(await evaluate(`document.querySelector('[data-path="client.name"]').value`), '');
  assert.equal(await evaluate(`document.querySelector('[data-path="unitPrice"]').value`), '0');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.document-content')).getPropertyValue('--doc-accent').trim()`), '#f58331');
  await waitFor(`document.querySelector('#preview-scroll').scrollHeight > document.querySelector('#preview-scroll').clientHeight`);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1100, y: 500, deltaX: 0, deltaY: 500 });
  await waitFor(`document.querySelector('#preview-scroll').scrollTop > 0`);
  await evaluate(`document.querySelector('#preview-scroll').scrollTop = document.querySelector('#preview-scroll').scrollHeight`);
  await waitFor(`document.querySelector('#preview-scroll').scrollTop > 0`);
  await evaluate(`document.querySelector('#preview-scroll').scrollTop = 0`);

  await click('[data-action="toggle-language"]');
  await waitFor(`document.documentElement.lang === 'en' && document.querySelector('.editor-title-row h1').textContent === 'Edit quotation'`);
  assert.equal(await evaluate(`document.querySelector('.doc-subtitle strong').textContent`), 'Quotation');
  await click('[data-action="toggle-language"]');
  await waitFor(`document.documentElement.lang === 'zh-CN' && document.querySelector('.editor-title-row h1').textContent === '编辑报价单'`);
  assert.equal(await evaluate(`document.querySelector('.doc-subtitle strong').textContent`), 'Quotation');
  await click('[data-action="toggle-language"]');
  await waitFor(`document.documentElement.lang === 'en'`);

  await click('[data-type="invoice"]');
  await waitFor(`document.querySelector('.doc-subtitle strong')?.textContent === 'Invoice'`);
  await setValue('[data-path="title"]', 'Robotics Teacher Workshop');
  await setValue('[data-path="client.name"]', 'Test Secondary School');
  await setValue('[data-path="description"]', 'Example service');
  await setValue('[data-path="quantity"]', '2');
  await setValue('[data-path="unitPrice"]', '100');
  await setValue('[data-path="discountValue"]', '10');
  await setValue('[data-path="taxRate"]', '6');
  await waitFor(`document.querySelector('#editor-calculation')?.textContent.includes('190.80')`);
  assert.equal(await evaluate(`document.querySelector('.doc-header h1').textContent`), 'Robotics Teacher Workshop');
  await screenshot('invoice');
  const invoicePdf = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false });
  await writeFile(`${OUTPUT}/invoice.pdf`, Buffer.from(invoicePdf.data, 'base64'));

  await evaluate('window.confirm = () => true');
  await click('[data-action="convert"][data-target="receipt"]');
  await waitFor(`document.querySelector('.doc-subtitle strong')?.textContent === 'Receipt'`);
  await waitFor(`document.querySelector('[data-path="amountReceived"]')?.value === '190.8'`);
  assert.match(await evaluate(`document.querySelector('.doc-received-amount').textContent`), /190\.80/);
  await screenshot('receipt');
  const receiptPdf = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false });
  await writeFile(`${OUTPUT}/receipt.pdf`, Buffer.from(receiptPdf.data, 'base64'));

  await new Promise((resolve) => setTimeout(resolve, 350));
  await send('Page.reload', { ignoreCache: true });
  await new Promise((resolve) => setTimeout(resolve, 300));
  await waitFor(`document.querySelector('[data-path="client.name"]')?.value === 'Test Secondary School'`);
  assert.equal(await evaluate(`document.documentElement.lang`), 'en');
  assert.equal(await evaluate(`document.querySelector('[data-path="client.name"]').value`), 'Test Secondary School');

  await click('[data-type="quotation"]');
  const beforeItems = await evaluate(`document.querySelectorAll('.item-editor').length`);
  await click('[data-action="add-item"]');
  assert.equal(await evaluate(`document.querySelectorAll('.item-editor').length`), beforeItems + 1);
  await click('.item-editor:last-child [data-action="remove-item"]');
  assert.equal(await evaluate(`document.querySelectorAll('.item-editor').length`), beforeItems);

  await click('[data-action="company"]');
  await waitFor(`document.querySelector('#company-dialog').open`);
  await evaluate(`(() => {
    const input = document.querySelector('#company-form [name="website"]');
    input.value = 'www.aioscout.io';
    return true;
  })()`);
  await click('#company-form [type="submit"]');
  assert.equal(await evaluate(`document.querySelector('#company-dialog').open`), false);

  const pdf = await send('Page.printToPDF', {
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
  });
  await writeFile(`${OUTPUT}/quotation.pdf`, Buffer.from(pdf.data, 'base64'));

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: APP_URL });
  await waitFor(`document.querySelector('.mobile-toolbar') && getComputedStyle(document.querySelector('.mobile-toolbar')).display === 'flex'`);
  await click('[data-view="preview"]');
  await waitFor(`document.querySelector('.workspace').dataset.mobileView === 'preview'`);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('#preview-panel')).display`), 'flex');
  await screenshot('mobile');

  assert.deepEqual(errors, []);
  console.log('Browser smoke test passed: editing, totals, conversion, persistence, items, company settings, PDF and mobile preview.');
} finally {
  socket?.close();
  chrome.kill('SIGTERM');
}
