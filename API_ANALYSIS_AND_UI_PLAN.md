# Invoice HITL Automation — API Analysis & UI Plan

## Part 1: API Understanding

### What Is This System?

This is an **Invoice HITL (Human-In-The-Loop) Automation** system. It processes invoice text, extracts structured data using an LLM, and pauses for human input when required fields cannot be extracted.

---

### Architecture Overview

```
┌─────────────────┐     ┌──────────────────────────────────────────────────────────┐
│   Raw Invoice   │     │                    LangGraph Workflow                     │
│   Text (OCR)    │────▶│  START → extract → validate → [human_review | END]        │
└─────────────────┘     └──────────────────────────────────────────────────────────┘
                                    │
                                    ▼
                         ┌─────────────────────┐
                         │  Groq LLM (Llama    │
                         │  3.3 70B Versatile) │
                         └─────────────────────┘
```

---

### Core Components

| File | Purpose |
|------|---------|
| `main.py` | FastAPI app with 3 endpoints |
| `agent.py` | LangGraph workflow (extract → validate → human_review) |
| `services.py` | LLM extraction, validation, routing logic |
| `schemas.py` | Pydantic models for request/response |
| `config.py` | GROQ_API_KEY, model name, required fields |

---

### API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/invoice/process` | Start processing raw invoice text |
| `POST` | `/invoice/human-input/{thread_id}` | Resume with human-filled missing fields |
| `GET` | `/invoice/status/{thread_id}` | Get current invoice state for a thread |

---

### Request/Response Schemas

#### 1. POST /invoice/process
**Request:**
```json
{
  "thread_id": "string",   // Unique session ID (e.g., UUID)
  "raw_text": "string"     // Raw OCR or extracted invoice text
}
```

**Response:** `InvoiceResponse`

---

#### 2. POST /invoice/human-input/{thread_id}
**Request:**
```json
{
  "data": {
    "invoice_id": "INV-001",      // Optional - fill missing fields
    "invoice_date": "2025-01-15",
    "due_date": "2025-02-15",
    "amount": "1,250.00",
    "vendor_name": "Acme Corp"
  }
}
```

**Response:** `InvoiceResponse`

---

#### 3. GET /invoice/status/{thread_id}
**Response:** `InvoiceResponse`

---

### InvoiceResponse Structure

```typescript
interface InvoiceResponse {
  status: "processing" | "waiting_for_human" | "completed";
  missing_fields: string[];   // e.g., ["invoice_id", "amount"]
  invoice_id?: string;
  invoice_date?: string;      // YYYY-MM-DD
  due_date?: string;         // YYYY-MM-DD
  amount?: string;
  vendor_name?: string;
}
```

---

### Required Fields (from config.py)

- `invoice_id`
- `invoice_date`
- `due_date`
- `amount`
- `vendor_name`

---

### Workflow Logic

1. **Start** → `route_on_start`:
   - If already `waiting_for_human` → go to `validate`
   - Else → go to `extract`

2. **extract** → Uses Groq LLM to parse raw text into `InvoiceState`

3. **validate** → Checks required fields:
   - Missing → `status = "waiting_for_human"`, `missing_fields` populated
   - All present → `status = "completed"`

4. **route_after_validation**:
   - `waiting_for_human` → `human_review` node (waits for human input)
   - `completed` → `END`

5. **human_review** → Returns state as-is; human fills via `/invoice/human-input/{thread_id}`

6. **State persistence** → `MemorySaver` checkpointer; each `thread_id` maintains its own state.

---

### Important Notes

- **Thread ID**: Must be consistent across process → human-input → status calls for the same invoice.
- **CORS**: FastAPI app has no CORS middleware; browser calls will fail. Use a proxy or add CORS.
- **API Base URL**: Default `http://localhost:8000` (uvicorn).

---

## Part 2: Node.js UI Plan

### Tech Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Server | **Express.js** | Simple, widely used, good for static + proxy |
| Frontend | **Vanilla HTML/CSS/JS** or **React** | Vanilla = minimal deps; React = richer UX |
| Styling | **Tailwind CSS** or **plain CSS** | Fast styling |
| Build | **None** (vanilla) or **Vite** (React) | Keep it simple |

**Recommended**: Express + vanilla HTML/CSS/JS for simplicity and quick iteration.

---

### Project Structure

```
invoice_hitl_automation/
├── api/                    # Existing Python API
├── ui/                     # New Node.js UI
│   ├── package.json
│   ├── server.js           # Express server + API proxy
│   ├── public/
│   │   ├── index.html      # Main app
│   │   ├── css/
│   │   │   └── styles.css
│   │   └── js/
│   │       ├── app.js      # Main logic
│   │       └── api.js      # API client
│   └── .env.example
└── API_ANALYSIS_AND_UI_PLAN.md
```

---

### UI Screens & User Flows

#### Screen 1: Submit Invoice
- **Textarea** for raw invoice text
- **Button**: "Process Invoice"
- On submit:
  - Generate `thread_id` (UUID)
  - Call `POST /invoice/process`
  - Show loading state
  - On response: go to Screen 2 or 3

#### Screen 2: Human Review (when `status === "waiting_for_human"`)
- Show extracted fields (read-only where present)
- **Editable inputs** only for `missing_fields`
- Labels: Invoice ID, Invoice Date, Due Date, Amount, Vendor Name
- **Button**: "Submit Corrections"
- On submit:
  - Call `POST /invoice/human-input/{thread_id}` with `data` object
  - Re-render based on new response (either completed or still waiting)

#### Screen 3: Completed
- Show all fields in a summary card
- **Button**: "Process Another Invoice" → back to Screen 1

#### Optional: Status Check
- If user refreshes or returns, use `GET /invoice/status/{thread_id}` to restore state (store `thread_id` in `sessionStorage`).

---

### UI Wireframe (ASCII)

```
┌─────────────────────────────────────────────────────────────────┐
│  Invoice HITL Automation                                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [Screen 1: Submit]                                             │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Paste raw invoice text (OCR output)...                   │   │
│  │                                                           │   │
│  │                                                           │   │
│  └─────────────────────────────────────────────────────────┘   │
│  [ Process Invoice ]                                            │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│  [Screen 2: Human Review]                                       │
│  Extracted: invoice_date ✓  due_date ✓  vendor_name ✓           │
│  Missing: invoice_id, amount                                    │
│  ┌──────────────┐  ┌──────────────┐                            │
│  │ Invoice ID   │  │ Amount       │                            │
│  │ [________]   │  │ [________]   │                            │
│  └──────────────┘  └──────────────┘                            │
│  [ Submit Corrections ]                                         │
├─────────────────────────────────────────────────────────────────┤
│  [Screen 3: Completed]                                          │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Invoice ID: INV-001    Amount: $1,250.00                  │   │
│  │ Vendor: Acme Corp       Date: 2025-01-15                  │   │
│  └─────────────────────────────────────────────────────────┘   │
│  [ Process Another Invoice ]                                    │
└─────────────────────────────────────────────────────────────────┘
```

---

### API Client (api.js)

```javascript
const API_BASE = '/api';  // Proxied through Express

async function processInvoice(threadId, rawText) {
  const res = await fetch(`${API_BASE}/invoice/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ thread_id: threadId, raw_text: rawText })
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function submitHumanInput(threadId, data) {
  const res = await fetch(`${API_BASE}/invoice/human-input/${threadId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data })
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function getStatus(threadId) {
  const res = await fetch(`${API_BASE}/invoice/status/${threadId}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
```

---

### Express Server (server.js)

- Serve static files from `public/`
- Proxy `/api/*` → `http://localhost:8000/*` (Python API)
- Port: 3000 (or from env)

```javascript
// Pseudocode
app.use(express.static('public'));
app.use('/api', createProxyMiddleware({
  target: 'http://localhost:8000',
  pathRewrite: { '^/api': '' }
}));
```

---

### Implementation Checklist

- [ ] Create `ui/` directory and `package.json`
- [ ] Install: `express`, `http-proxy-middleware`, `cors` (optional)
- [ ] Implement `server.js` with static + proxy
- [ ] Create `index.html` with layout for 3 screens
- [ ] Create `api.js` with fetch wrappers
- [ ] Create `app.js` with state machine (submit → review → completed)
- [ ] Add `styles.css` for layout and responsiveness
- [ ] Store `thread_id` in sessionStorage for refresh recovery
- [ ] Add error handling and loading states
- [ ] Add `.env` for API URL (default localhost:8000)
- [ ] Document: run Python API first, then `node server.js`

---

### Dependencies (package.json)

```json
{
  "name": "invoice-hitl-ui",
  "version": "1.0.0",
  "scripts": {
    "start": "node server.js",
    "dev": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "http-proxy-middleware": "^2.0.6"
  }
}
```

---

### Running the Full Stack

1. **Terminal 1** (Python API):
   ```bash
   cd api && python -m uvicorn main:api --host 0.0.0.0 --port 8000
   ```

2. **Terminal 2** (Node UI):
   ```bash
   cd ui && npm install && npm start
   ```

3. Open `http://localhost:3000` in browser.

---

### Potential Enhancements

- **File upload**: Allow PDF/image upload; OCR via Tesseract or cloud API (separate service).
- **History**: List of processed invoices (would need backend storage).
- **Validation**: Client-side date/amount format validation before submit.
- **Dark mode**: Toggle for accessibility.
- **Toast notifications**: Success/error feedback.

---

## Summary

| Aspect | Detail |
|--------|--------|
| **System** | Invoice HITL automation with LLM extraction + human correction |
| **API** | 3 endpoints: process, human-input, status |
| **UI approach** | Node.js (Express) + static HTML/JS, proxy to Python API |
| **Screens** | Submit → Human Review → Completed |
| **Key UX** | Show only missing fields for editing; persist thread_id for recovery |
