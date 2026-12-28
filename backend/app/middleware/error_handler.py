from fastapi import Request

from fastapi.responses import (
    JSONResponse,
)



from sqlalchemy.exc import SQLAlchemyError
from app.utils import telemetry

from app.schemas.base_response import (
    ErrorResponse,
)

async def global_exception_handler(

    request: Request,

    exc: Exception,
):

    telemetry.error("DATABASE_ERROR" if isinstance(exc, SQLAlchemyError) else "INTERNAL_ERROR")

    return JSONResponse(

        status_code=500,

        content=ErrorResponse(
            error="Internal Server Error"
        ).model_dump()
    )
