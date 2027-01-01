"""Orchestrates /stocks/{ticker}/ratios: statements and quote in, ratings out.

Statements are cached for hours and the quote for seconds, so price-based
ratios move with the market without refetching the filings.
"""

import json
from functools import lru_cache
from pathlib import Path

from redis import Redis

from app.cache.cache import cached_json
from app.cache.keys import TTL_FUNDAMENTALS, fundamentals_key
from app.services import stock_service
from app.services.market_data.base import FundamentalsDTO, MarketDataProvider
from app.services.ratios import analyse

NOTE = (
    "Ratings compare reported figures with sector peers. They describe the company "
    "today and are not a price forecast. Educational only, not financial advice."
)
BENCHMARKS_PATH = Path(__file__).with_name("ratio_benchmarks.json")
# Currencies whose prices, and so market values, are quoted in hundredths.
_MINOR_UNIT_CURRENCIES = {"GBp", "GBX", "ILA", "ZAc"}
MARKET = "Market"


@lru_cache
def benchmarks() -> dict:
    return json.loads(BENCHMARKS_PATH.read_text())


def market_value(quote: dict) -> float | None:
    cap = quote.get("market_cap")
    if cap and quote.get("currency") in _MINOR_UNIT_CURRENCIES:
        return cap / 100
    return cap


def get_ratios(redis: Redis, provider: MarketDataProvider, raw_ticker: str) -> dict:
    ticker = stock_service.normalize_ticker(raw_ticker)
    quote = stock_service.get_quote(redis, provider, ticker)
    fundamentals = FundamentalsDTO(
        **cached_json(
            redis,
            fundamentals_key(ticker),
            TTL_FUNDAMENTALS,
            lambda: provider.get_fundamentals(ticker).model_dump(),
        )
    )

    base = {
        "ticker": ticker,
        "available": False,
        "message": None,
        "overall": None,
        "score": None,
        "counts": {"bullish": 0, "neutral": 0, "bearish": 0},
        "groups": [],
        "peer_group": None,
        "peer_count": None,
        "peers_as_of": None,
        "statements_as_of": fundamentals.as_of,
        "note": NOTE,
    }
    if not fundamentals.has_statements:
        message = (
            "No company financials for this symbol. Funds, indexes and currencies do not "
            "report earnings, so they have no ratios to rate."
        )
        return {**base, "message": message}

    data = benchmarks()
    # Cloud hosts are often refused the profile that names the sector, so the
    # benchmark file remembers it for the companies it was built from.
    sector = fundamentals.sector or data["tickers"].get(ticker)
    fundamentals.sector = sector
    peer_group = sector if sector in data["groups"] else MARKET
    group = data["groups"][peer_group]
    peers = f"{peer_group} companies" if peer_group != MARKET else "large companies"

    return {
        **base,
        "available": True,
        **analyse(fundamentals, market_value(quote), group["ratios"].get, peers),
        "peer_group": peer_group if peer_group != MARKET else "All sectors",
        "peer_count": group["companies"],
        "peers_as_of": data["as_of"],
    }
