"""FocusFlow backend: health + metrics endpoints, a small sessions API,
and (in production) static hosting of the built React app."""

import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field

from .config import settings
from .metrics import FOCUS_MINUTES, POMODOROS, START_TIME, MetricsMiddleware

logging.basicConfig(level=settings.log_level.upper(), format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("focusflow")

app = FastAPI(title="FocusFlow API", version=settings.app_version)
app.add_middleware(MetricsMiddleware)


class SessionIn(BaseModel):
    minutes: int = Field(gt=0, le=180, description="Length of the completed focus session")


# Counters reported by /api/stats. They live in memory (per replica); Prometheus is the
# source of truth for totals across replicas.
_totals = {"sessions": 0, "minutes": 0}


@app.get("/health", tags=["ops"])
def health() -> dict:
    """Used by Kubernetes liveness/readiness probes and Docker HEALTHCHECK."""
    import time

    return {
        "status": "ok",
        "version": settings.app_version,
        "environment": settings.app_env,
        "uptime_seconds": round(time.time() - START_TIME, 1),
    }


@app.get("/metrics", tags=["ops"])
def metrics() -> Response:
    """Prometheus scrape endpoint."""
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/api/sessions", status_code=201, tags=["api"])
def record_session(body: SessionIn) -> dict:
    """Called by the UI whenever a focus session finishes."""
    POMODOROS.inc()
    FOCUS_MINUTES.inc(body.minutes)
    _totals["sessions"] += 1
    _totals["minutes"] += body.minutes
    log.info("focus session recorded: %s min", body.minutes)
    return {"recorded": True, **_totals}


@app.get("/api/stats", tags=["api"])
def stats() -> dict:
    return dict(_totals)


# --- Static frontend (only when the built app is present, i.e. inside the Docker image) ---
_static = Path(settings.static_dir) if settings.static_dir else None
if _static and _static.is_dir():
    if (_static / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=_static / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path.startswith(("api/", "health", "metrics")):
            raise HTTPException(status_code=404)
        candidate = (_static / full_path).resolve()
        if full_path and candidate.is_file() and _static.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_static / "index.html")
