"""Company ratios: the maths, the rules that stop a misleading label, the
statement parser, and the endpoint."""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.cache.redis_client import get_redis
from app.main import app
from app.services import ratio_service
from app.services.market_data.base import FundamentalsDTO
from app.services.market_data.fake_provider import FakeProvider
from app.services.market_data.registry import get_provider
from app.services.market_data.yfinance_provider import parse_statements
from app.services.ratios import SPECS, Value, analyse, compute, percentile, rate
from tests.conftest import InMemoryRedis, make_user

SPEC = {s.key: s for s in SPECS}
TENS = [float(x) for x in range(0, 101, 10)]


def company(**changes) -> FundamentalsDTO:
    base = dict(
        ticker="TEST", sector="Technology", statement_currency="USD", fx_rate=1.0,
        revenue=1000, gross_profit=600, operating_income=300, ebit=300, ebitda=350,
        net_income=200, interest_expense=30, free_cash_flow=250, dividends_paid=50,
        common_equity=800, total_assets=2000, total_debt=400, cash=150,
        current_assets=500, current_liabilities=250, inventory=100,
        quarter_revenue=275, quarter_revenue_year_ago=250,
        quarter_net_income=60, quarter_net_income_year_ago=50,
        forward_pe=16, trailing_eps=2.0, forward_eps=2.5,
    )  # fmt: skip
    return FundamentalsDTO(**{**base, **changes})


@pytest.mark.parametrize(
    ("key", "expected"),
    [
        ("pe", 20), ("forward_pe", 16), ("pb", 5), ("ps", 4),
        ("peg", 0.8),  # price 40 / EPS 2 = 20, over 25% expected growth
        ("ev_ebitda", (4000 + 400 - 150) / 350), ("fcf_yield", 6.25),
        ("roe", 25), ("roa", 10), ("gross_margin", 60), ("operating_margin", 30),
        ("net_margin", 20), ("revenue_growth", 10), ("earnings_growth", 20),
        ("current_ratio", 2), ("quick_ratio", 1.6), ("debt_to_equity", 0.5),
        ("interest_coverage", 10), ("dividend_yield", 1.25), ("payout_ratio", 25),
    ],
)  # fmt: skip
def test_each_ratio(key: str, expected: float) -> None:
    assert compute(company(), 4000)[key].value == pytest.approx(expected)


def test_every_spec_is_computed() -> None:
    assert set(compute(company(), 4000)) == set(SPEC)


def test_foreign_statements_are_converted_before_comparing() -> None:
    # Statements in a currency worth 0.03 of the quote currency.
    values = compute(company(fx_rate=0.03), 4000 * 0.03)
    assert values["pe"].value == pytest.approx(20)
    assert values["ps"].value == pytest.approx(4)


def test_no_exchange_rate_means_no_price_ratio_but_margins_still_work() -> None:
    values = compute(company(fx_rate=None), 4000)
    assert values["pe"].value is None and values["pe"].forced is None
    assert values["net_margin"].value == pytest.approx(20)


def test_a_loss_is_bearish_not_cheap() -> None:
    result = rate(SPEC["pe"], compute(company(net_income=-10), 4000)["pe"], TENS, "peers")
    assert result["value"] is None
    assert result["verdict"] == "bearish"


def test_negative_equity_is_unrated_not_a_bargain() -> None:
    values = compute(company(common_equity=-5), 4000)
    for key in ("pb", "roe", "debt_to_equity"):
        assert rate(SPEC[key], values[key], TENS, "peers")["verdict"] is None


def test_bank_only_gets_the_ratios_that_apply() -> None:
    bank = company(sector="Financial Services", current_assets=None)
    values = compute(bank, 4000)
    assert values["ev_ebitda"].value is None
    assert values["pe"].value == pytest.approx(20)


def test_property_companies_are_not_judged_on_payout() -> None:
    values = compute(company(sector="Real Estate", dividends_paid=300), 4000)
    assert values["payout_ratio"].value is None and values["payout_ratio"].forced is None
    assert values["dividend_yield"].value == pytest.approx(7.5)


def test_loss_to_profit_reads_as_improvement() -> None:
    values = compute(company(quarter_net_income_year_ago=-5), 4000)
    assert values["earnings_growth"].forced[0] == "bullish"


@pytest.mark.parametrize(
    ("value", "expected"), [(-5, 0), (0, 0), (25, 25), (50, 50), (100, 100), (400, 100)]
)
def test_percentile_interpolates(value: float, expected: float) -> None:
    assert percentile(value, TENS) == pytest.approx(expected)


def test_percentile_of_a_tie_is_its_middle() -> None:
    assert percentile(5, [5.0] * 11) == pytest.approx(50)


def test_direction_flips_the_verdict() -> None:
    assert rate(SPEC["pe"], Value(10), TENS, "peers")["verdict"] == "bullish"
    assert rate(SPEC["pe"], Value(90), TENS, "peers")["verdict"] == "bearish"
    assert rate(SPEC["roe"], Value(90), TENS, "peers")["verdict"] == "bullish"
    assert rate(SPEC["roe"], Value(50), TENS, "peers")["verdict"] == "neutral"


def test_best_of_a_bad_bunch_is_not_bullish() -> None:
    losing_sector = [float(x) for x in range(-110, 0, 10)]
    assert rate(SPEC["net_margin"], Value(-15), losing_sector, "peers")["verdict"] == "neutral"


def test_unsustainable_payout_and_uncovered_interest_are_bearish() -> None:
    wide = [x * 10 for x in TENS]
    assert rate(SPEC["payout_ratio"], Value(140), wide, "peers")["verdict"] == "bearish"
    low = [x / 1000 for x in TENS]
    assert rate(SPEC["interest_coverage"], Value(0.5), low, "peers")["verdict"] == "bearish"


def test_groups_count_equally_and_dividends_do_not_score() -> None:
    result = analyse(company(), 4000, lambda key: TENS, "peers")
    scored = [g["score"] for g in result["groups"] if g["key"] != "dividends"]
    assert result["score"] == pytest.approx(sum(scored) / 4, abs=0.1)
    assert sum(result["counts"].values()) == len(SPECS)


def test_too_little_data_gives_no_overall_verdict() -> None:
    sparse = FundamentalsDTO(ticker="X", revenue=100, net_income=10, fx_rate=1)
    assert analyse(sparse, 1000, lambda key: TENS, "peers")["overall"] is None


def row(name: str, *points: tuple[str, float]) -> dict:
    return {
        "meta": {"type": [name]},
        name: [
            {"asOfDate": d, "currencyCode": "TWD", "reportedValue": {"raw": v}} for d, v in points
        ],
    }


def test_parser_picks_latest_and_matches_the_year_ago_quarter() -> None:
    out = parse_statements(
        [
            row("trailingNetIncomeCommonStockholders", ("2025-09-30", 1), ("2026-09-30", 2)),
            row(
                "quarterlyOperatingRevenue",
                ("2025-06-30", 5), ("2025-09-30", 10), ("2026-06-30", 11), ("2026-09-30", 12),
            ),
            row("trailingCashDividendsPaid", ("2026-09-30", -4)),
            row("quarterlyInventory", ("2024-12-31", 99)),
            {"meta": {"type": ["quarterlyTotalDebt"]}},
        ],
        today=date(2026, 12, 28),
    )  # fmt: skip
    assert out["net_income"] == 2
    assert (out["quarter_revenue"], out["quarter_revenue_year_ago"]) == (12, 10)
    assert out["dividends_paid"] == 4
    assert "inventory" not in out  # stale
    assert "total_debt" not in out  # never reported
    assert out["statement_currency"] == "TWD"
    assert out["as_of"] == "2026-09-30"


def test_pence_quotes_become_pounds() -> None:
    assert ratio_service.market_value({"market_cap": 500, "currency": "GBp"}) == 5
    assert ratio_service.market_value({"market_cap": 500, "currency": "USD"}) == 500


def test_benchmarks_cover_every_sector() -> None:
    data = ratio_service.benchmarks()
    assert len(data["groups"]) == 12
    for name, group in data["groups"].items():
        assert group["companies"] >= 30, name
        for key, points in group["ratios"].items():
            assert key in SPEC
            assert len(points) == 11 and points == sorted(points)


@pytest.fixture
def signed_in():
    app.dependency_overrides[get_provider] = lambda: FakeProvider()
    app.dependency_overrides[get_current_user] = lambda: make_user()
    app.dependency_overrides[get_redis] = lambda: InMemoryRedis()
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_endpoint(signed_in: TestClient) -> None:
    body = signed_in.get("/api/v1/stocks/AAPL/ratios").json()
    assert body["available"] is True
    assert body["peer_group"] == "Technology"
    assert body["overall"] in ("bullish", "neutral", "bearish")
    assert sum(len(g["ratios"]) for g in body["groups"]) == len(SPECS)
    assert "not financial advice" in body["note"]


def test_a_fund_explains_why_it_has_none(signed_in: TestClient) -> None:
    body = signed_in.get("/api/v1/stocks/SPY/ratios").json()
    assert body["available"] is False
    assert "Funds" in body["message"]


def test_bad_ticker_is_404(signed_in: TestClient) -> None:
    assert signed_in.get("/api/v1/stocks/not$real/ratios").status_code == 404
