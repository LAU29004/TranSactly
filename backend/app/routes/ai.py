from fastapi import APIRouter
from fastapi import Depends

from app.models.user import User

from app.services.auth.dependencies import (
    get_current_user,
)

from app.schemas.ai_schema import (
    AIChatRequest,
    AIChatResponse,
)

from app.services.assistant.assistant_service import answer
from fastapi import Request
from app.middleware.rate_limiter import limiter

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI"],
)

@router.post("/chat", response_model=AIChatResponse, response_model_exclude_unset=True)
@limiter.limit("20/minute")
def ai_chat(
      request: Request,
    payload: AIChatRequest,
    current_user: User = Depends(
        get_current_user
    ),
):
    return answer(current_user, payload.message, thread_id=payload.thread_id, mobile=False)
