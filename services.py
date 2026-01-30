from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
from schemas import InvoiceState
from config import Config

def extract_invoice_fields(state: InvoiceState) -> InvoiceState:
    llm = ChatGroq(
        model=Config.GROQ_MODEL_NAME,
        temperature=Config.TEMPERATURE,
        groq_proxy=Config.GROQ_API_KEY
    )

    structured_llm = llm.with_structured_output(InvoiceState)

    prompt = ChatPromptTemplate.from_template(
        """Extract invoice information from the text below.
            If a field is missing, return null.
            Do NOT guess values.

            Invoice text:
            {text}
            """
                )

    chain = prompt | structured_llm

    result: InvoiceState = chain.invoke(
        {"text": state.raw_text}
    )

    # Preserve raw_text from original state
    result.raw_text = state.raw_text

    return result

# ============= Validation Function =============

def validate_invoice(state: InvoiceState) -> InvoiceState:
    state.missing_fields = [
        field
        for field in Config.REQUIRED_FIELDS
        if getattr(state, field) is None
    ]

    state.status = (
        "waiting_for_human"
        if state.missing_fields
        else "completed"
    )

    return state

# ============= Routing Function =============

def route_after_validation(state: InvoiceState) -> str:
    if state.status == "waiting_for_human":
        return "human_review"
    return "end"

# ============= Human Review Function =============

def human_review(state: InvoiceState) -> InvoiceState:
    # Just return state, graph will END here
    return state

# ============= Start Routing Function =============
def route_on_start(state: InvoiceState):
    if state.status == "waiting_for_human":
        return "validate"
    return "extract"