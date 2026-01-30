# Invoice HITL Frontend

Web UI for the Invoice HITL Automation API.

## Setup

```bash
npm install
```

## Run

1. Start the Python API first (from project root):
   ```bash
   cd api && python -m uvicorn main:api --host 0.0.0.0 --port 8000
   ```

2. Start the frontend:
   ```bash
   npm start
   ```

3. Open http://localhost:3000 in your browser.

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Frontend server port |
| `API_URL` | http://localhost:8000 | Python API base URL |
