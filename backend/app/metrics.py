"""Prometheus metrics definitions and the HTTP middleware that records them."""

import time

from prometheus_client import Counter, Gauge, Histogram, Info
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from .config import settings

# --- HTTP metrics (request count, duration, errors derive from `status`) -------------
HTTP_REQUESTS = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "path", "status"],
)
HTTP_DURATION = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5),
)
HTTP_IN_PROGRESS = Gauge("http_requests_in_progress", "HTTP requests currently being handled")

# --- Application metrics -------------------------------------------------------------
START_TIME = time.time()
UPTIME = Gauge("focusflow_uptime_seconds", "Seconds since the application started")
UPTIME.set_function(lambda: time.time() - START_TIME)

APP_INFO = Info("focusflow_app", "Application build information")
APP_INFO.info({"version": settings.app_version, "environment": settings.app_env})

POMODOROS = Counter("focusflow_pomodoros_completed_total", "Focus sessions completed by users")
FOCUS_MINUTES = Counter("focusflow_focus_minutes_total", "Total focus minutes completed by users")

# Paths we do not want to record (scrapes would otherwise measure themselves).
IGNORED_PATHS = {"/metrics"}


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path in IGNORED_PATHS:
            return await call_next(request)

        method = request.method
        start = time.perf_counter()
        HTTP_IN_PROGRESS.inc()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            return response
        finally:
            HTTP_IN_PROGRESS.dec()
            # Use the route template (/api/sessions) not the raw URL, so label cardinality stays small.
            route = request.scope.get("route")
            path = getattr(route, "path", None) or "unmatched"
            HTTP_REQUESTS.labels(method, path, str(status)).inc()
            HTTP_DURATION.labels(method, path).observe(time.perf_counter() - start)
