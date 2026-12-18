"""The health check used by uptime monitors."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health_get() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_head() -> None:
    assert client.head("/health").status_code == 200
