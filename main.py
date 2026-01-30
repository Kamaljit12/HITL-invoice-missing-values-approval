# main.py
from fastapi import FastAPI, HTTPException
from agent import workflow
from schemas import (
    InvoiceProcessRequest,
    HumanInputRequest,
    InvoiceResponse
)

api = FastAPI(title="Invoice HITL API")
graph_app = workflow()

# ------------------------------------
# 1. Start invoice processing
# ------------------------------------
@api.post("/invoice/process", response_model=InvoiceResponse)
def process_invoice(req: InvoiceProcessRequest):
    result = graph_app.invoke(
        {"raw_text": req.raw_text},
        config={"configurable": {"thread_id": req.thread_id}}
    )
    return result


# ------------------------------------
# 2. Resume with human input
# ------------------------------------
@api.post("/invoice/human-input/{thread_id}", response_model=InvoiceResponse)
def human_input(thread_id: str, req: HumanInputRequest):
    result = graph_app.invoke(
        req.data,
        config={"configurable": {"thread_id": thread_id}}
    )
    return result


# ------------------------------------
# 3. Get current invoice state
# ------------------------------------
@api.get("/invoice/status/{thread_id}", response_model=InvoiceResponse)
def get_status(thread_id: str):
    try:
        result = graph_app.invoke(
            None,
            config={"configurable": {"thread_id": thread_id}}
        )
        return result
    except Exception:
        raise HTTPException(status_code=404, detail="Invoice not found")


if __name__== "__main__":
    import uvicorn
    print("Starting Invoice HITL API on http://localhost:8000")
    uvicorn.run("main:api", host="0.0.0.0", port=8000, reload=True)