"""Endpoint tests using the fake provider (no network).

The search and quote endpoints don't touch Postgres, so these run hermetically
against the in-memory TestClient + local Redis. DB-backed history is verified
manually / via integration runs.

These routes require authentication, so the fixture signs in as a test user;
test_access_control.py covers what happens when it doesn't.
"""

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.cache.redis_client import get_redis
from app.main import app
from app.services.market_data.fake_provider import FakeProvider
from app.services.market_data.registry import get_provider
from tests.conftest import InMemoryRedis, make_user


@pytest.fixture
def fake_client() -> TestClient:
    app.dependency_overrides[get_provider] = lambda: FakeProvider()
    app.dependency_overrides[get_current_user] = lambda: make_user()
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_search_endpoint(fake_client: TestClient) -> None:
    resp = fake_client.get("/api/v1/stocks/search", params={"q": "apple"})
    assert resp.status_code == 200
    symbols = [r["symbol"] for r in resp.json()]
    assert "AAPL" in symbols


def test_quote_endpoint(fake_client: TestClient) -> None:
    resp = fake_client.get("/api/v1/stocks/NVDA/quote")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ticker"] == "NVDA"
    assert body["price"] > 0


def test_invalid_range_is_422(fake_client: TestClient) -> None:
    resp = fake_client.get("/api/v1/stocks/AAPL/history", params={"range": "99y"})
    assert resp.status_code == 422

def test_sparklines_skip_what_cannot_be_drawn(fake_client: TestClient) -> None:
    app.dependency_overrides[get_redis] = lambda: InMemoryRedis()
    resp = fake_client.get("/api/v1/stocks/sparklines", params={"symbols": "aapl, NVDA,bad$one"})
    assert resp.status_code == 200
    assert set(resp.json()) == {"AAPL", "NVDA"}
    assert len(resp.json()["AAPL"]) > 10


def test_too_many_sparklines_is_422(fake_client: TestClient) -> None:
    symbols = ",".join(f"T{i}" for i in range(25))
    resp = fake_client.get("/api/v1/stocks/sparklines", params={"symbols": symbols})
    assert resp.status_code == 422
