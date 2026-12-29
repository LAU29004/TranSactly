"""Propagate an authenticated request's ledger through existing analytics sessions."""
from contextvars import ContextVar
from sqlalchemy import event
from sqlalchemy.orm import with_loader_criteria
from app.db.session import SessionLocal
from app.models.transaction import Transaction
from app.models.ai_chat import AIChatMessage

mode = ContextVar("finance_mode", default=None)
storage_zone = ContextVar("finance_storage_zone", default=None)


@event.listens_for(SessionLocal, "do_orm_execute")
def restrict_ledger(state):
    current = mode.get()
    if not current or not state.is_select or state.execution_options.get("all_ledgers"):
        return
    demo = current == "demo"
    state.statement = state.statement.options(
        with_loader_criteria(Transaction, Transaction.source == "demo" if demo
                             else Transaction.source != "demo", include_aliases=True),
        with_loader_criteria(AIChatMessage, AIChatMessage.role.like("demo:%") if demo
                             else ~AIChatMessage.role.like("demo:%"), include_aliases=True),
    )
