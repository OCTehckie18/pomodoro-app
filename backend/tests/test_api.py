from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def metric_value(text: str, prefix: str) -> float:
    for line in text.splitlines():
        if line.startswith(prefix):
            return float(line.rsplit(" ", 1)[1])
    return 0.0


def test_health_ok():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["uptime_seconds"] >= 0


def test_metrics_exposes_prometheus_format():
    client.get("/health")
    r = client.get("/metrics")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/plain")
    for name in (
        "http_requests_total",
        "http_request_duration_seconds_bucket",
        "focusflow_uptime_seconds",
        "focusflow_pomodoros_completed_total",
    ):
        assert name in r.text


def test_request_counter_increments_with_route_label():
    before = metric_value(client.get("/metrics").text, 'http_requests_total{method="GET",path="/health",status="200"}')
    client.get("/health")
    after = metric_value(client.get("/metrics").text, 'http_requests_total{method="GET",path="/health",status="200"}')
    assert after == before + 1


def test_record_session_updates_counters():
    before = metric_value(client.get("/metrics").text, "focusflow_pomodoros_completed_total")
    r = client.post("/api/sessions", json={"minutes": 25})
    assert r.status_code == 201
    assert r.json()["recorded"] is True
    text = client.get("/metrics").text
    assert metric_value(text, "focusflow_pomodoros_completed_total") == before + 1
    assert metric_value(text, "focusflow_focus_minutes_total") >= 25


def test_record_session_validation():
    assert client.post("/api/sessions", json={"minutes": 0}).status_code == 422
    assert client.post("/api/sessions", json={"minutes": 999}).status_code == 422
    assert client.post("/api/sessions", json={}).status_code == 422


def test_error_responses_are_counted():
    client.post("/api/sessions", json={"minutes": 0})
    text = client.get("/metrics").text
    assert 'path="/api/sessions",status="422"' in text


def test_stats_endpoint():
    assert set(client.get("/api/stats").json()) == {"sessions", "minutes"}


def test_unknown_route_is_404():
    assert client.get("/nope").status_code == 404
