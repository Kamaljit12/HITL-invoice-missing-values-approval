/**
 * Invoice HITL UI - State management and DOM logic
 */

const FIELD_LABELS = {
  invoice_id: 'Invoice ID',
  invoice_date: 'Invoice Date (YYYY-MM-DD)',
  due_date: 'Due Date (YYYY-MM-DD)',
  amount: 'Amount',
  vendor_name: 'Vendor Name'
};

const FIELDS = ['invoice_id', 'invoice_date', 'due_date', 'amount', 'vendor_name'];

// DOM elements
const screens = {
  submit: document.getElementById('screen-submit'),
  review: document.getElementById('screen-review'),
  completed: document.getElementById('screen-completed')
};

const rawTextArea = document.getElementById('raw-text');
const btnProcess = document.getElementById('btn-process');
const btnSubmitCorrections = document.getElementById('btn-submit-corrections');
const btnAnother = document.getElementById('btn-another');
const extractedFieldsEl = document.getElementById('extracted-fields');
const missingFieldsEl = document.getElementById('missing-fields');
const completedFieldsEl = document.getElementById('completed-fields');
const loadingEl = document.getElementById('loading');
const toastEl = document.getElementById('toast');

// State
let currentThreadId = null;
let currentInvoice = null;

// --- Helpers ---

function generateThreadId() {
  return crypto.randomUUID ? crypto.randomUUID() : 'thread-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

function showScreen(name) {
  Object.keys(screens).forEach(k => screens[k].classList.add('hidden'));
  if (screens[name]) screens[name].classList.remove('hidden');
}

function setLoading(show) {
  loadingEl.classList.toggle('hidden', !show);
}

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.className = 'toast ' + (isError ? 'toast-error' : 'toast-success');
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), 4000);
}

function saveThreadId(id) {
  try {
    sessionStorage.setItem('invoice_thread_id', id);
  } catch (_) {}
}

function getSavedThreadId() {
  try {
    return sessionStorage.getItem('invoice_thread_id');
  } catch (_) {
    return null;
  }
}

function clearSavedThreadId() {
  try {
    sessionStorage.removeItem('invoice_thread_id');
  } catch (_) {}
}

// --- Render ---

function renderExtractedFields(invoice) {
  const items = FIELDS
    .filter(f => invoice[f] != null && invoice[f] !== '')
    .map(f => `<div class="field-item extracted"><span class="label">${FIELD_LABELS[f]}</span><span class="value">${escapeHtml(invoice[f])}</span></div>`);
  extractedFieldsEl.innerHTML = items.length ? items.join('') : '<p class="empty">No fields extracted yet.</p>';
}

function renderMissingFields(invoice) {
  const missing = invoice.missing_fields || [];
  missingFieldsEl.innerHTML = missing.map(field => {
    const label = FIELD_LABELS[field] || field;
    const id = `input-${field}`;
    return `
      <div class="field-item missing">
        <label for="${id}">${label}</label>
        <input type="text" id="${id}" name="${field}" placeholder="Enter ${label}" />
      </div>
    `;
  }).join('');
}

function renderCompletedFields(invoice) {
  const items = FIELDS
    .filter(f => invoice[f] != null && invoice[f] !== '')
    .map(f => `<div class="field-item"><span class="label">${FIELD_LABELS[f]}</span><span class="value">${escapeHtml(invoice[f])}</span></div>`);
  completedFieldsEl.innerHTML = items.length ? items.join('') : '';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getHumanInputData() {
  const data = {};
  FIELDS.forEach(field => {
    const input = document.getElementById(`input-${field}`);
    if (input) {
      data[field] = input.value.trim() || null;
    } else {
      data[field] = currentInvoice?.[field] ?? null;
    }
  });
  return data;
}

// --- Handlers ---

function handleResponse(res) {
  currentInvoice = res;
  saveThreadId(currentThreadId);

  if (res.status === 'completed') {
    showScreen('completed');
    renderCompletedFields(res);
  } else if (res.status === 'waiting_for_human') {
    showScreen('review');
    renderExtractedFields(res);
    renderMissingFields(res);
  } else {
    showScreen('submit');
    showToast('Processing... Please try again.', false);
  }
}

async function onProcess() {
  const rawText = rawTextArea.value.trim();
  if (!rawText) {
    showToast('Please enter invoice text.', true);
    return;
  }

  currentThreadId = generateThreadId();
  setLoading(true);
  try {
    const res = await processInvoice(currentThreadId, rawText);
    handleResponse(res);
  } catch (err) {
    showToast(err.message || 'Failed to process invoice.', true);
  } finally {
    setLoading(false);
  }
}

async function onSubmitCorrections() {
  const data = getHumanInputData();
  setLoading(true);
  try {
    const res = await submitHumanInput(currentThreadId, data);
    handleResponse(res);
  } catch (err) {
    showToast(err.message || 'Failed to submit corrections.', true);
  } finally {
    setLoading(false);
  }
}

function onProcessAnother() {
  currentThreadId = null;
  currentInvoice = null;
  rawTextArea.value = '';
  clearSavedThreadId();
  showScreen('submit');
}

// --- Init ---

function init() {
  btnProcess.addEventListener('click', onProcess);
  btnSubmitCorrections.addEventListener('click', onSubmitCorrections);
  btnAnother.addEventListener('click', onProcessAnother);

  // Restore from session if user refreshed during review
  const saved = getSavedThreadId();
  if (saved) {
    currentThreadId = saved;
    getStatus(saved)
      .then(res => {
        currentInvoice = res;
        if (res.status === 'completed') {
          showScreen('completed');
          renderCompletedFields(res);
        } else if (res.status === 'waiting_for_human') {
          showScreen('review');
          renderExtractedFields(res);
          renderMissingFields(res);
        }
      })
      .catch(() => clearSavedThreadId());
  }
}

init();
