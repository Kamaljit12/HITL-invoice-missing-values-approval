# Invoice HITL Automation

An **Invoice Human-In-The-Loop (HITL) Automation** system that extracts structured data from raw invoice text using AI, validates required fields, and pauses for human input when the model cannot extract certain values.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [API Reference](#api-reference)
- [Frontend](#frontend)
- [Workflow](#workflow)
- [Tech Stack](#tech-stack)
- [License](#license)

---

## Overview

This system automates invoice data extraction by:

1. **Accepting raw invoice text** — From OCR output, copy-paste, or manual input
2. **Extracting structured fields** — Uses Groq (Llama 3.3 70B) to parse invoice data
3. **Validating required fields** — Checks for: `invoice_id`, `invoice_date`, `due_date`, `amount`, `vendor_name`
4. **Pausing for human review** — When fields are missing, the workflow pauses and waits for human input
5. **Resuming with corrections** — Human fills in missing values; the system re-validates and completes

The backend uses **LangGraph** for workflow orchestration with state persistence per session (`thread_id`).

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Frontend (Node.js)                             │
│  Express server (port 3000) → serves UI + proxies /api/* to Python backend   │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API (Python/FastAPI)                           │
│  FastAPI (port 8000) → 3 endpoints: process, human-input, status           │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           LangGraph Workflow                                │
│  START → extract (LLM) → validate → [human_review | END]                     │
│  State persisted per thread_id (MemorySaver)                                │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Groq LLM                                       │
│  Model: llama-3.3-70b-versatile | Structured output: InvoiceState            │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
invoice_hitl_automation/
├── api/                          # Python backend
│   ├── main.py                   # FastAPI app & endpoints
│   ├── agent.py                  # LangGraph workflow definition
│   ├── services.py               # LLM extraction, validation, routing
│   ├── schemas.py                # Pydantic models
│   ├── config.py                 # Configuration (env vars)
│   └── .env                      # API keys (create from .env.example)
│
├── frontend/                     # Node.js web UI
│   ├── server.js                 # Express server + API proxy
│   ├── package.json
│   ├── public/
│   │   ├── index.html            # Main app
│   │   ├── css/styles.css        # Styles
│   │   └── js/
│   │       ├── api.js           # API client
│   │       └── app.js           # UI state & logic
│   └── README.md
│
├── README.md                     # This file
└── API_ANALYSIS_AND_UI_PLAN.md   # Detailed API & UI design doc
```

---

## Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **Groq API key** — Get one at [console.groq.com](https://console.groq.com)

---

## Installation

### 1. Clone or navigate to the project

```bash
cd invoice_hitl_automation
```

### 2. Set up the Python API

```bash
cd api
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install fastapi uvicorn langchain-core langchain-groq langgraph pydantic python-dotenv
```

### 3. Set up the frontend

```bash
cd ../frontend
npm install
```

---

## Configuration

### API (Python)

Create `api/.env`:

```env
GROQ_API_KEY=your_groq_api_key_here
```

Optional (defaults shown):

| Variable       | Default                    | Description              |
|----------------|----------------------------|--------------------------|
| `GROQ_API_KEY` | (required)                 | Groq API key             |
| `GROQ_MODEL_NAME` | `llama-3.3-70b-versatile` | Model name (in config.py) |

### Frontend (Node.js)

| Variable   | Default                 | Description              |
|------------|-------------------------|--------------------------|
| `PORT`     | `3000`                  | Frontend server port     |
| `API_URL`  | `http://localhost:8000` | Python API base URL      |

---

## Running the Application

### 1. Start the Python API

```bash
cd api
python -m uvicorn main:api --host 0.0.0.0 --port 8000
```

Or with auto-reload:

```bash
cd api
uvicorn main:api --host 0.0.0.0 --port 8000 --reload
```

### 2. Start the frontend

```bash
cd frontend
npm run dev
```

Or with a custom port:

```bash
PORT=3001 npm run dev
```

### 3. Open the app

Navigate to **http://localhost:3000** (or your configured port) in your browser.

---

## API Reference

Base URL: `http://localhost:8000`

### 1. Process Invoice

Start processing raw invoice text.

**Endpoint:** `POST /invoice/process`

**Request body:**

```json
{
  "thread_id": "string",
  "raw_text": "string"
}
```

| Field      | Type   | Description                                      |
|------------|--------|--------------------------------------------------|
| `thread_id`| string | Unique session ID (e.g. UUID)                    |
| `raw_text` | string | Raw OCR or extracted invoice text                |

**Response:** `InvoiceResponse`

---

### 2. Submit Human Input

Resume processing with human-filled missing fields.

**Endpoint:** `POST /invoice/human-input/{thread_id}`

**Request body:**

```json
{
  "data": {
    "invoice_id": "INV-001",
    "invoice_date": "2025-01-15",
    "due_date": "2025-02-15",
    "amount": "1,250.00",
    "vendor_name": "Acme Corp"
  }
}
```

| Field | Type  | Description                                      |
|-------|-------|--------------------------------------------------|
| `data`| object| Object with invoice field names and values       |

**Response:** `InvoiceResponse`

---

### 3. Get Invoice Status

Get current invoice state for a thread.

**Endpoint:** `GET /invoice/status/{thread_id}`

**Response:** `InvoiceResponse`

---

### InvoiceResponse Schema

```json
{
  "status": "processing" | "waiting_for_human" | "completed",
  "missing_fields": ["invoice_id", "amount"],
  "invoice_id": "INV-001",
  "invoice_date": "2025-01-15",
  "due_date": "2025-02-15",
  "amount": "1,250.00",
  "vendor_name": "Acme Corp"
}
```

| Field           | Type     | Description                                      |
|-----------------|----------|--------------------------------------------------|
| `status`        | string   | `processing`, `waiting_for_human`, or `completed` |
| `missing_fields`| string[] | Fields that could not be extracted                |
| `invoice_id`    | string?  | Invoice number                                   |
| `invoice_date`  | string?  | Issue date (YYYY-MM-DD)                          |
| `due_date`      | string?  | Due date (YYYY-MM-DD)                            |
| `amount`        | string?  | Total amount                                     |
| `vendor_name`   | string?  | Vendor/company name                               |

---

## Frontend

The frontend is a single-page app with three main screens:

1. **Submit** — Textarea for raw invoice text; "Process Invoice" button
2. **Human Review** — Extracted fields (read-only); editable inputs for `missing_fields`; "Submit Corrections" button
3. **Completed** — Summary of all fields; "Process Another Invoice" button

Features:

- Dark theme UI
- Loading overlay during API calls
- Toast notifications for success/error
- Session recovery via `sessionStorage` (refresh during review restores state)
- API proxy to avoid CORS (frontend calls `/api/*`, proxied to Python backend)

---

## Workflow

1. **User submits raw text** → `POST /invoice/process` with `thread_id` and `raw_text`
2. **Extract** → LLM parses text into structured `InvoiceState`
3. **Validate** → Check required fields; set `missing_fields` and `status`
4. **Route:**
   - If `status === "completed"` → End
   - If `status === "waiting_for_human"` → Pause at `human_review`
5. **Human fills missing fields** → `POST /invoice/human-input/{thread_id}` with `data`
6. **Resume** → Graph re-runs from `validate` with updated state
7. **Repeat** until all required fields are present → `status === "completed"`

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| API       | FastAPI, Uvicorn |
| Workflow  | LangGraph, LangChain |
| LLM       | Groq (Llama 3.3 70B) |
| Frontend  | Express.js, Vanilla HTML/CSS/JS |
| Proxy     | http-proxy-middleware |

---

## License

MIT
