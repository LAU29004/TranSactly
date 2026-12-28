"""ASGI middleware outside rate limiting and request validation."""
from fastapi import Request
from starlette.datastructures import MutableHeaders

from app.utils import telemetry
from app.utils.logger import emit_request, request_logger
from .error_handler import global_exception_handler


class RequestLogging:
    def __init__(self, app, file_enabled=False):
        self.app = app
        request_logger(file_enabled)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        metrics = telemetry.Metrics()
        token = telemetry.current.set(metrics)
        status = None

        async def tracked_send(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                MutableHeaders(scope=message)["X-Request-ID"] = metrics.request_id
            await send(message)

        try:
            await self.app(scope, receive, tracked_send)
        except Exception as exc:
            if status is not None:
                telemetry.error("INTERNAL_ERROR")
                # Never hand a potentially sensitive traceback to the server logger.
                raise RuntimeError("Response delivery failed") from None
            response = await global_exception_handler(Request(scope), exc)
            await response(scope, receive, tracked_send)
        finally:
            telemetry.current.reset(token)
            route = getattr(scope.get("route"), "path", None)
            emit_request(metrics.finish(scope.get("method"), route, status or 500))
