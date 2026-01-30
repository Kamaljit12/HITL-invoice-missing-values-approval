import os
from dotenv import load_dotenv
load_dotenv()

class Config:
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY")
    GROQ_MODEL_NAME: str = "llama-3.3-70b-versatile"
    TEMPERATURE: float = 0.0
    REQUIRED_FIELDS = [
    "invoice_id",
    "invoice_date",
    "due_date",
    "amount",
    "vendor_name"]