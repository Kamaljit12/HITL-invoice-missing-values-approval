/**
 * API client for Invoice HITL backend
 * All requests are proxied through Express to avoid CORS
 */

const API_BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      const json = JSON.parse(text);
      message = json.detail || json.error || text;
    } catch (_) {}
    throw new Error(message);
  }
  return text ? JSON.parse(text) : null;
}

/**
 * Start processing raw invoice text
 * @param {string} threadId - Unique session ID
 * @param {string} rawText - Raw OCR or extracted invoice text
 * @returns {Promise<InvoiceResponse>}
 */
async function processInvoice(threadId, rawText) {
  return request('/invoice/process', {
    method: 'POST',
    body: JSON.stringify({ thread_id: threadId, raw_text: rawText })
  });
}

/**
 * Submit human-filled missing fields to resume processing
 * @param {string} threadId - Session ID from process step
 * @param {Object} data - Object with field names and values (e.g. { invoice_id: "INV-001", amount: "1,250.00" })
 * @returns {Promise<InvoiceResponse>}
 */
async function submitHumanInput(threadId, data) {
  return request(`/invoice/human-input/${threadId}`, {
    method: 'POST',
    body: JSON.stringify({ data })
  });
}

/**
 * Get current invoice state for a thread
 * @param {string} threadId - Session ID
 * @returns {Promise<InvoiceResponse>}
 */
async function getStatus(threadId) {
  return request(`/invoice/status/${threadId}`);
}
