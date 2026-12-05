import {
  convertDocument,
  createDocument,
  loadState,
  normaliseState,
  saveState,
} from './lib/data.js';
import { renderDocument } from './lib/document.js';
import { renderForm, renderCalculation } from './lib/form.js';
import {
  calculateTotals,
  DOCUMENT_LABELS,
  escapeHtml,
  setAtPath,
  uid,
} from './lib/utils.js';

const ICON_PATHS = {
  quotation: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  invoice: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2Z"/><path d="M9 7h6M9 11h6M9 15h3"/>',
  receipt: '<path d="M4 2v20l3-2 3 2 2-2 3 2 2-2 3 2V2l-3 2-3-2-2 2-3-2-2 2-3-2Z"/><path d="M16 8H8M16 12H8M13 16H8"/>',
  building: '<path d="M3 21h18M6 21V4h12v17M9 8h1M14 8h1M9 12h1M14 12h1M10 21v-5h4v5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6Z"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.12.38.36.72.7.94.3.2.66.3 1.02.3H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.76Z"/>',
};

function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] ?? ''}</svg>`;
}

let state = loadState();
let zoom = 82;
let saveTimer;
let toastTimer;
let pendingLogo = state.company.logo;
let originalTitle = document.title;

const app = document.querySelector('#app');
app.innerHTML = `
  <header class="app-header">
    <a class="app-brand" href="./" aria-label="AIoScout Document Studio 首页">
      <span class="brand-mark" aria-hidden="true"><img src="./assets/logo.svg" alt="" /></span>
      <span class="brand-type">AIoScout<small>Document studio</small></span>
    </a>
    <nav class="document-tabs" aria-label="单据类型">
      ${['quotation', 'invoice', 'receipt'].map((type) => `<button type="button" class="document-tab" data-type="${type}" role="tab" aria-selected="false">${icon(type)}<span>${DOCUMENT_LABELS[type]}</span></button>`).join('')}
    </nav>
    <div class="header-actions">
      <span id="save-status" class="save-status"><i></i>已保存到本机</span>
      <button type="button" class="header-button" data-action="company">${icon('building')}<span>公司资料</span></button>
      <details class="backup-menu">
        <summary class="header-button">${icon('download')}<span>备份</span></summary>
        <div class="backup-popover">
          <button type="button" data-action="export-backup">${icon('download')}导出 JSON 备份</button>
          <button type="button" data-action="import-backup">${icon('upload')}恢复 JSON 备份</button>
        </div>
      </details>
      <button type="button" class="primary-button export-button" data-action="print" title="在打印对话框中选择“另存为 PDF”">${icon('printer')}<span>导出 PDF</span></button>
    </div>
  </header>

  <div class="mobile-toolbar">
    <div class="mobile-view-switch" aria-label="视图">
      <button type="button" data-view="edit" class="is-active">${icon('edit')}编辑</button>
      <button type="button" data-view="preview">${icon('eye')}预览</button>
    </div>
    <span id="mobile-document-number"></span>
  </div>

  <main class="workspace" data-mobile-view="edit">
    <section id="editor-panel" class="editor-panel" aria-label="单据编辑器">
      <div id="editor" class="editor"></div>
    </section>
    <section id="preview-panel" class="preview-panel" aria-label="实时预览">
      <div class="preview-toolbar">
        <div class="preview-label"><span class="live-dot"></span>实时预览 <small>A4 · 210 × 297 mm</small></div>
        <div class="zoom-controls">
          <button type="button" class="icon-button" data-action="zoom-out" title="缩小" aria-label="缩小预览">${icon('minus')}</button>
          <button type="button" id="zoom-value" class="zoom-value" data-action="zoom-fit" title="适应窗口">82%</button>
          <button type="button" class="icon-button" data-action="zoom-in" title="放大" aria-label="放大预览">${icon('plus')}</button>
          <span class="toolbar-divider"></span>
          <button type="button" class="icon-button" data-action="zoom-fit" title="适应窗口" aria-label="预览适应窗口">${icon('fit')}</button>
        </div>
      </div>
      <div id="preview-scroll" class="preview-scroll">
        <div id="paper-viewport" class="paper-viewport">
          <div id="paper-scale" class="paper-scale">
            <div id="paper" class="document-paper"></div>
          </div>
        </div>
      </div>
      <div class="preview-footer">${icon('check')}无需上传文件<span>·</span>草稿仅保存在此浏览器</div>
    </section>
  </main>

  <dialog id="company-dialog" class="company-dialog">
    <form id="company-form">
      <div class="dialog-header">
        <div><span class="eyebrow">Shared profile</span><h2>公司资料</h2><p>这些资料会应用于所有报价单、发票和收据。</p></div>
        <button type="button" class="icon-button" data-action="close-company" aria-label="关闭">×</button>
      </div>
      <div class="company-logo-editor">
        <div id="company-logo-preview" class="company-logo-preview"></div>
        <div><strong>公司标志（可选）</strong><p>PNG、JPG 或 SVG，仅在浏览器本地处理。</p><div class="logo-actions"><label class="secondary-button file-button">上传图片<input id="company-logo-input" type="file" accept="image/png,image/jpeg,image/svg+xml" hidden /></label><button type="button" class="text-button" data-action="remove-logo">移除</button></div></div>
      </div>
      <div class="form-grid company-form-grid">
        <label class="form-field"><span>公司名称</span><input name="name" required /></label>
        <label class="form-field field-half"><span>电子邮箱</span><input name="email" type="email" /></label>
        <label class="form-field field-half"><span>联系电话</span><input name="phone" /></label>
        <label class="form-field field-half"><span>网站</span><input name="website" /></label>
        <label class="form-field field-half"><span>品牌色</span><span class="color-input"><input name="accent" type="color" /><input name="accentText" aria-label="品牌色 HEX" maxlength="7" /></span></label>
        <label class="form-field"><span>地址</span><textarea name="address" rows="2"></textarea></label>
      </div>
      <div class="dialog-actions"><button type="button" class="secondary-button" data-action="close-company">取消</button><button type="submit" class="primary-button">保存公司资料</button></div>
    </form>
  </dialog>`;

const editor = document.querySelector('#editor');
const paper = document.querySelector('#paper');
const workspace = document.querySelector('.workspace');
const previewScroll = document.querySelector('#preview-scroll');
const paperScale = document.querySelector('#paper-scale');
const paperViewport = document.querySelector('#paper-viewport');
const companyDialog = document.querySelector('#company-dialog');
const companyForm = document.querySelector('#company-form');
const importFile = document.querySelector('#import-file');

function currentDocument() {
  return state.documents[state.activeType];
}

function showToast(message, isError = false) {
  const toast = document.querySelector('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle('is-error', isError);
  toast.classList.add('is-visible');
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

function scheduleSave() {
  const status = document.querySelector('#save-status');
  status.classList.add('is-saving');
  status.innerHTML = '<i></i>正在保存…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      saveState(state);
      status.classList.remove('is-saving');
      status.innerHTML = '<i></i>已保存到本机';
    } catch {
      status.innerHTML = '<i></i>保存失败';
      showToast('浏览器存储空间不足，请先导出 JSON 备份。', true);
    }
  }, 220);
}

function updatePaperSize() {
  const scale = zoom / 100;
  paperScale.style.transform = `scale(${scale})`;
  paperViewport.style.width = `${paper.offsetWidth * scale}px`;
  paperViewport.style.height = `${paper.offsetHeight * scale}px`;
  document.querySelector('#zoom-value').textContent = `${Math.round(zoom)}%`;
}

function renderPreview() {
  paper.innerHTML = renderDocument(currentDocument(), state.company);
  requestAnimationFrame(updatePaperSize);
}

function renderEditor() {
  editor.innerHTML = renderForm(currentDocument());
  document.querySelector('#mobile-document-number').textContent = currentDocument().number;
}

function renderAll() {
  document.querySelectorAll('.document-tab').forEach((tab) => {
    const active = tab.dataset.type === state.activeType;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  renderEditor();
  renderPreview();
  scheduleSave();
}

function updateCalculations() {
  const calculation = document.querySelector('#editor-calculation');
  if (calculation) calculation.innerHTML = renderCalculation(currentDocument());
}

function setMobileView(view) {
  workspace.dataset.mobileView = view;
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.view === view);
  });
  if (view === 'preview') requestAnimationFrame(() => {
    if (window.innerWidth <= 900) fitPreview();
    else updatePaperSize();
  });
}

function fitPreview() {
  const available = previewScroll.clientWidth - (window.innerWidth <= 900 ? 28 : 56);
  zoom = Math.max(25, Math.min(120, Math.floor((available / 794) * 100)));
  updatePaperSize();
}

function switchDocument(type) {
  if (!DOCUMENT_LABELS[type]) return;
  state.activeType = type;
  renderAll();
}

function findItem(element) {
  const itemElement = element.closest('[data-item-id]');
  return currentDocument().items.find((item) => item.id === itemElement?.dataset.itemId);
}

editor.addEventListener('input', (event) => {
  const input = event.target.closest('[data-path]');
  if (!input) return;
  const path = input.dataset.path;
  const item = findItem(input);
  const value = input.type === 'number'
    ? (input.value === '' ? 0 : input.valueAsNumber)
    : input.value;
  if (item) item[path] = value;
  else setAtPath(currentDocument(), path, value);

  if (path === 'currency' || path === 'discountType') {
    renderEditor();
  } else if (item) {
    const lineTotal = input.closest('.item-editor').querySelector('.item-line-total');
    const updated = currentDocument().items.find((entry) => entry.id === item.id);
    lineTotal.textContent = Number(updated.unitPrice) === 0
      && Boolean(String(updated.description).trim() || String(updated.note).trim())
      ? 'Included'
      : new Intl.NumberFormat('en-HK', { style: 'currency', currency: currentDocument().currency }).format(updated.quantity * updated.unitPrice);
  }
  updateCalculations();
  renderPreview();
  scheduleSave();
});

app.addEventListener('click', (event) => {
  const typeButton = event.target.closest('[data-type]');
  if (typeButton) {
    switchDocument(typeButton.dataset.type);
    return;
  }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    setMobileView(viewButton.dataset.view);
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const document = currentDocument();

  if (action === 'add-item') {
    document.items.push({ id: uid(), description: '', note: '', quantity: 1, unit: 'item', unitPrice: 0 });
    renderEditor();
    renderPreview();
    scheduleSave();
    const items = editor.querySelectorAll('.item-editor');
    items[items.length - 1]?.querySelector('input')?.focus();
  }
  if (action === 'remove-item') {
    const item = findItem(button);
    if (item && document.items.length > 1) {
      document.items = document.items.filter((entry) => entry.id !== item.id);
      renderEditor();
      renderPreview();
      updateCalculations();
      scheduleSave();
    }
  }
  if (action === 'move-item') {
    const item = findItem(button);
    const index = document.items.findIndex((entry) => entry.id === item?.id);
    const nextIndex = index + Number(button.dataset.direction);
    if (index >= 0 && nextIndex >= 0 && nextIndex < document.items.length) {
      [document.items[index], document.items[nextIndex]] = [document.items[nextIndex], document.items[index]];
      renderEditor();
      renderPreview();
      scheduleSave();
    }
  }
  if (action === 'fill-total') {
    document.amountReceived = calculateTotals(document).total;
    renderEditor();
    renderPreview();
    scheduleSave();
  }
  if (action === 'convert') {
    const target = button.dataset.target;
    const confirmed = window.confirm(`将当前内容复制为${DOCUMENT_LABELS[target]}，并替换已有的${DOCUMENT_LABELS[target]}草稿。是否继续？`);
    if (confirmed) {
      state.documents[target] = convertDocument(document, target);
      state.activeType = target;
      renderAll();
      showToast(`已复制为${DOCUMENT_LABELS[target]}，原单据仍保留。`);
    }
  }
  if (action === 'reset') {
    if (window.confirm(`重置当前${DOCUMENT_LABELS[state.activeType]}？此操作会清除已填写的内容。`)) {
      state.documents[state.activeType] = createDocument(state.activeType);
      renderAll();
      showToast('当前单据已重置为示例内容。');
    }
  }
  if (action === 'zoom-in' || action === 'zoom-out') {
    zoom = Math.max(38, Math.min(150, zoom + (action === 'zoom-in' ? 5 : -5)));
    updatePaperSize();
  }
  if (action === 'zoom-fit') fitPreview();
  if (action === 'print') printDocument();
  if (action === 'company') openCompanyDialog();
  if (action === 'close-company') companyDialog.close();
  if (action === 'remove-logo') {
    pendingLogo = '';
    renderCompanyLogo();
  }
  if (action === 'export-backup') exportBackup();
  if (action === 'import-backup') importFile.click();
});

function syncPrintRoot() {
  const root = document.querySelector('#print-root');
  root.innerHTML = `<div class="document-paper">${renderDocument(currentDocument(), state.company)}</div>`;
}

function printDocument() {
  syncPrintRoot();
  originalTitle = document.title;
  document.title = `${currentDocument().number}-${DOCUMENT_LABELS[state.activeType]}`;
  window.print();
}

window.addEventListener('beforeprint', syncPrintRoot);
window.addEventListener('afterprint', () => { document.title = originalTitle; });
window.addEventListener('beforeunload', () => {
  try { saveState(state); } catch { /* The user has already been notified if storage is unavailable. */ }
});

function renderCompanyLogo() {
  const preview = document.querySelector('#company-logo-preview');
  preview.innerHTML = pendingLogo
    ? `<img src="${escapeHtml(pendingLogo)}" alt="公司标志预览" />`
    : '<span>LOGO</span>';
}

function openCompanyDialog() {
  const company = state.company;
  for (const name of ['name', 'email', 'phone', 'website', 'address', 'accent']) {
    companyForm.elements[name].value = company[name] ?? '';
  }
  companyForm.elements.accentText.value = company.accent;
  pendingLogo = company.logo;
  renderCompanyLogo();
  companyDialog.showModal();
}

companyForm.elements.accent.addEventListener('input', (event) => {
  companyForm.elements.accentText.value = event.target.value;
});
companyForm.elements.accentText.addEventListener('input', (event) => {
  if (/^#[0-9a-f]{6}$/i.test(event.target.value)) companyForm.elements.accent.value = event.target.value;
});

companyForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(companyForm);
  const accentText = String(formData.get('accentText'));
  state.company = {
    name: String(formData.get('name')).trim() || 'Your company',
    email: String(formData.get('email')).trim(),
    phone: String(formData.get('phone')).trim(),
    website: String(formData.get('website')).trim(),
    address: String(formData.get('address')).trim(),
    accent: /^#[0-9a-f]{6}$/i.test(accentText) ? accentText : String(formData.get('accent')),
    logo: pendingLogo,
  };
  companyDialog.close();
  renderPreview();
  scheduleSave();
  showToast('公司资料已更新。');
});

companyDialog.addEventListener('click', (event) => {
  if (event.target === companyDialog) companyDialog.close();
});

document.querySelector('#company-logo-input').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片超过 5 MB，请选择较小的图片。', true);
    return;
  }
  try {
    pendingLogo = await resizeImage(file);
    renderCompanyLogo();
  } catch {
    showToast('无法读取这张图片，请换用 PNG 或 JPG。', true);
  }
  event.target.value = '';
});

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onerror = reject;
      image.onload = () => {
        const scale = Math.min(1, 480 / image.width, 160 / image.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function exportBackup() {
  const payload = {
    app: 'AIoScout Document Studio',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `aioscout-documents-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  document.querySelector('.backup-menu').open = false;
  showToast('JSON 备份已导出。');
}

importFile.addEventListener('change', async () => {
  const file = importFile.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const data = parsed.data ?? parsed;
    if (!data.documents || typeof data.documents !== 'object') throw new Error('Invalid backup');
    if (!window.confirm('恢复备份会替换当前所有草稿，是否继续？')) return;
    state = normaliseState(data);
    saveState(state);
    renderAll();
    showToast('备份已恢复。');
  } catch {
    showToast('无法恢复：请选择由本应用导出的有效 JSON 备份。', true);
  } finally {
    importFile.value = '';
  }
});

const resizeObserver = new ResizeObserver(updatePaperSize);
resizeObserver.observe(paper);
window.addEventListener('resize', () => requestAnimationFrame(updatePaperSize));

renderAll();
requestAnimationFrame(() => {
  if (window.innerWidth > 1100) fitPreview();
});
