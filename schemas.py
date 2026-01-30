# schemas.py
from typing import Optional, List, Literal
from pydantic import BaseModel, Field

class InvoiceProcessRequest(BaseModel):
    thread_id: str
    raw_text: str

class HumanInputRequest(BaseModel):
    data: dict  # missing fields filled by human

class InvoiceResponse(BaseModel):
    status: str
    missing_fields: List[str]
    invoice_id: Optional[str]
    invoice_date: Optional[str]
    due_date: Optional[str]
    amount: Optional[str]
    vendor_name: Optional[str]


class InvoiceState(BaseModel):
    raw_text: str = Field(
        ...,
        description="Raw OCR or extracted text from the invoice document"
    )

    invoice_id: Optional[str] = Field(
        None,
        description="Unique invoice number or identifier"
    )
    invoice_date: Optional[str] = Field(
        None,
        description="Invoice issue date in YYYY-MM-DD format"
    )
    due_date: Optional[str] = Field(
        None,
        description="Payment due date in YYYY-MM-DD format"
    )
    amount: Optional[str] = Field(
        None,
        description="Total invoice amount including taxes"
    )
    vendor_name: Optional[str] = Field(
        None,
        description="Name of the vendor or company issuing the invoice"
    )

    missing_fields: List[str] = Field(
        default_factory=list,
        description="List of required fields that could not be extracted"
    )

    status: Literal["processing", "waiting_for_human", "completed"] = Field(
    "processing",
    description="Current processing status"
    )
