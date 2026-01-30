from langgraph.graph import StateGraph, END, START
from langgraph.checkpoint.memory import MemorySaver
from schemas import InvoiceState
from services import (extract_invoice_fields,
                    route_on_start,
                    validate_invoice,
                    human_review,
                    route_after_validation)

def workflow():
    memory = MemorySaver()

    graph = StateGraph(InvoiceState)

    # Nodes
    graph.add_node("extract", extract_invoice_fields)
    graph.add_node("validate", validate_invoice)
    graph.add_node("human_review", human_review)


    # START routing
    graph.add_conditional_edges(
        START,
        route_on_start,
        {
            "extract": "extract",
            "validate": "validate"
        }
    )

    graph.add_edge("extract", "validate")

    graph.add_conditional_edges(
        "validate",
        route_after_validation,
        {
            "human_review": "human_review",
            "end": END
        }
    )

    graph.add_edge("human_review", END)

    return graph.compile(checkpointer=memory)
