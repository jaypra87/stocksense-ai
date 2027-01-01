"""Rebuild app/services/ratio_benchmarks.json from live company data.

    python -m scripts.build_ratio_benchmarks

Takes the largest companies in each sector, computes their ratios with the
same code that rates a stock, and stores each ratio's distribution as eleven
quantiles (0%, 10%, ... 100%). Run it every quarter or so, after most
companies have reported.
"""

import json
import logging
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import lru_cache
from typing import TypeVar

import numpy as np

from app.services.market_data.yfinance_provider import YFinanceProvider
from app.services.ratio_service import BENCHMARKS_PATH, MARKET, market_value
from app.services.ratios import compute

T = TypeVar("T")

SECTORS = [
    "Basic Materials",
    "Communication Services",
    "Consumer Cyclical",
    "Consumer Defensive",
    "Energy",
    "Financial Services",
    "Healthcare",
    "Industrials",
    "Real Estate",
    "Technology",
    "Utilities",
]
PER_SECTOR = 50
MIN_PEERS = 12  # fewer than this and a rank means little
WORKERS = 3  # Yahoo refuses bursts, and a refusal locks out the whole address
RETRY_WAITS = (5, 20, 45)


class PatientProvider(YFinanceProvider):
    """Remembers exchange rates, so a sector of foreign listings asks once."""

    @lru_cache(maxsize=256)  # noqa: B019 — one instance, lives as long as the script
    def fx_rate(self, source: str | None, target: str | None) -> float | None:
        return super().fx_rate(source, target)


provider = PatientProvider()


def with_retries(fetch: Callable[[], T]) -> T:
    for wait in RETRY_WAITS:
        try:
            return fetch()
        except Exception as exc:  # noqa: BLE001 — vendor raises bare Exceptions
            print(f"  {str(exc)[:90]}; waiting {wait}s")
            time.sleep(wait)
    return fetch()


def largest(sector: str) -> list[dict]:
    """The sector's largest US-listed companies, quotes included, in one call.
    Second share classes are dropped so no company counts twice."""
    import yfinance as yf

    query = yf.EquityQuery(
        "and",
        [
            yf.EquityQuery("eq", ["sector", sector]),
            yf.EquityQuery("is-in", ["exchange", "NMS", "NYQ"]),
        ],
    )
    quotes = with_retries(
        lambda: yf.screen(query, size=PER_SECTOR * 2, sortField="intradaymarketcap", sortAsc=False)
    )["quotes"]
    seen: set[str] = set()
    out = []
    for q in quotes:
        name = q.get("longName") or q["symbol"]
        if q.get("marketCap") and q.get("quoteType") == "EQUITY" and name not in seen:
            seen.add(name)
            out.append(q)
    return out[:PER_SECTOR]


def measure(quote: dict, sector: str) -> dict[str, float] | None:
    ticker = quote["symbol"]
    rows = with_retries(lambda: provider.statements(ticker))
    info = {
        "sector": sector,
        "forwardPE": quote.get("forwardPE"),
        "trailingEps": quote.get("epsTrailingTwelveMonths"),
        "forwardEps": quote.get("epsForward"),
    }
    fundamentals = provider.build_fundamentals(ticker, rows, info, quote.get("currency"))
    if not fundamentals.has_statements:
        return None
    cap = market_value({"market_cap": quote["marketCap"], "currency": quote.get("currency")})
    return {k: v.value for k, v in compute(fundamentals, cap).items() if v.value is not None}


def summarise(rows: list[dict[str, float]]) -> dict:
    ratios = {}
    for key in sorted({k for r in rows for k in r}):
        sample = [r[key] for r in rows if key in r]
        if len(sample) >= MIN_PEERS:
            points = np.quantile(sample, np.linspace(0, 1, 11))
            ratios[key] = [round(float(p), 4) for p in points]
    return {"companies": len(rows), "ratios": ratios}


def main() -> None:
    logging.getLogger("yfinance").setLevel(logging.CRITICAL)
    jobs = [(quote, name) for name in SECTORS for quote in largest(name)]
    print(f"{len(jobs)} companies")
    # An error that outlasts the retries stops the run: a file missing half a
    # sector would skew every rank without anyone noticing.
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        results = list(pool.map(lambda job: measure(*job), jobs))

    groups: dict[str, list] = {name: [] for name in SECTORS}
    for (_, name), row in zip(jobs, results, strict=True):
        if row:
            groups[name].append(row)
    out = {
        "as_of": datetime.now(UTC).date().isoformat(),
        "groups": {name: summarise(rows) for name, rows in groups.items()},
        "tickers": {q["symbol"]: n for (q, n), row in zip(jobs, results, strict=True) if row},
    }
    out["groups"][MARKET] = summarise([r for rows in groups.values() for r in rows])
    BENCHMARKS_PATH.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    for name, group in out["groups"].items():
        print(f"{name}: {group['companies']} companies, {len(group['ratios'])} ratios")


if __name__ == "__main__":
    main()
