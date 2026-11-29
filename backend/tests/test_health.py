from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, base_url="http://localhost")


def test_liveness_does_not_require_database():
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_checks_database():
    session = MagicMock()
    with patch("app.main.SessionLocal", return_value=session):
        response = client.get("/health/ready")
    assert response.status_code == 200
    session.execute.assert_called_once()
    session.close.assert_called_once()


def test_api_prefix_works_without_nginx_rewrite():
    response = client.get("/api/health/live")
    assert response.status_code == 200
