"""yfinance-backed provider. Good for development — no API key required.

yfinance scrapes Yahoo Finance, so calls can be slow or rate-limited. The cache
layer above this (see stock_service) is what protects us from hammering it.

Not all Yahoo endpoints are equally available. The chart endpoint behind
`Ticker.history()` is public, but `fast_info`, `info`, `news` and `Search` go
through the crumb/cookie-authenticated API, which Yahoo routinely refuses from
datacenter IPs — so on a cloud host the first group keeps working while the
second fails. That asymmetry is why the calls below fall back to candles
wherever a value can be derived from them: a blocked quote endpoint should cost
us freshness and a few extra fields, not the whole page.
"""

# yfinance (and the BeautifulSoup stack it drags in) is imported inside each
# method: it costs a third of a second on a laptop and far more on the free
# tier's shared CPU, and no request that starts a session needs it.
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime

from app.services.market_data.base import (
    CandleDTO,
    FundamentalsDTO,
    InvalidTickerError,
    MarketDataProvider,
    MetadataDTO,
    NewsItemDTO,
    ProviderError,
    QuoteDTO,
    SearchResultDTO,
)
from app.services.market_data.symbols import search_offline

logger = logging.getLogger(__name__)

# Statement lines by period. "trailing" is Yahoo's own trailing-twelve-month sum.
_TRAILING = {
    "OperatingRevenue": "revenue",
    "GrossProfit": "gross_profit",
    "OperatingIncome": "operating_income",
    "EBIT": "ebit",
    "NormalizedEBITDA": "ebitda",
    "NetIncomeCommonStockholders": "net_income",
    "InterestExpense": "interest_expense",
    "FreeCashFlow": "free_cash_flow",
    "CashDividendsPaid": "dividends_paid",
}
_BALANCE = {
    "CommonStockEquity": "common_equity",
    "PreferredStockEquity": "preferred_equity",
    "MinorityInterest": "minority_interest",
    "TotalAssets": "total_assets",
    "TotalDebt": "total_debt",
    "CashCashEquivalentsAndShortTermInvestments": "cash",
    "CurrentAssets": "current_assets",
    "CurrentLiabilities": "current_liabilities",
    "Inventory": "inventory",
}
_QUARTERLY = {
    "OperatingRevenue": "quarter_revenue",
    "NetIncomeCommonStockholders": "quarter_net_income",
}
_STATEMENTS_URL = "https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/"
# Prices quoted in a hundredth of the currency: pence, agorot, cents.
_MINOR_UNITS = {"GBp": "GBP", "GBX": "GBP", "ILA": "ILS", "ZAc": "ZAR"}
_DAY = 86_400


class YFinanceProvider(MarketDataProvider):
    name = "yfinance"

    def search(self, query: str, limit: int = 10) -> list[SearchResultDTO]:
        import yfinance as yf

        try:
            results = yf.Search(query, max_results=limit).quotes
        except Exception as exc:  # noqa: BLE001 — vendor lib raises bare Exceptions
            logger.warning("yfinance search failed for %r: %s", query, exc)
            results = []

        out: list[SearchResultDTO] = []
        for r in results:
            symbol = r.get("symbol")
            if not symbol:
                continue
            out.append(
                SearchResultDTO(
                    symbol=symbol,
                    name=r.get("longname") or r.get("shortname"),
                    exchange=r.get("exchange"),
                    type=r.get("quoteType"),
                )
            )

        if not out:
            # Upstream search refused us (or genuinely knows nothing). Fall back
            # to the offline index so a name query like "google" still resolves.
            out = [SearchResultDTO(**r) for r in search_offline(query, limit)]
        return out

    def get_quote(self, ticker: str) -> QuoteDTO:
        import yfinance as yf

        try:
            fi = yf.Ticker(ticker).fast_info
            last = fi.get("lastPrice") if isinstance(fi, dict) else fi.last_price
        except Exception as exc:  # noqa: BLE001
            logger.warning("fast_info failed for %s (%s); deriving from candles", ticker, exc)
            return self._quote_from_candles(ticker)

        if last is None:
            return self._quote_from_candles(ticker)

        def g(attr: str) -> float | None:
            try:
                return getattr(fi, attr)
            except Exception:  # noqa: BLE001
                return None

        prev = g("previous_close")
        change = (last - prev) if (last is not None and prev) else None
        change_pct = (change / prev * 100) if (change is not None and prev) else None

        return QuoteDTO(
            ticker=ticker,
            price=float(last),
            previous_close=prev,
            change=change,
            change_percent=change_pct,
            open=g("open"),
            day_high=g("day_high"),
            day_low=g("day_low"),
            volume=g("last_volume"),
            market_cap=g("market_cap"),
            fifty_two_week_high=g("year_high"),
            fifty_two_week_low=g("year_low"),
            currency=g("currency"),
            exchange=g("exchange"),
            as_of=datetime.now(UTC),
        )

    def get_candles(self, ticker: str, period: str, interval: str) -> list[CandleDTO]:
        import yfinance as yf

        try:
            df = yf.Ticker(ticker).history(period=period, interval=interval, auto_adjust=False)
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"history fetch failed for {ticker}: {exc}") from exc

        if df.empty:
            return []

        candles: list[CandleDTO] = []
        for ts, row in df.iterrows():
            candles.append(
                CandleDTO(
                    timestamp=ts.to_pydatetime().astimezone(UTC),
                    open=float(row["Open"]),
                    high=float(row["High"]),
                    low=float(row["Low"]),
                    close=float(row["Close"]),
                    adj_close=float(row["Adj Close"]) if "Adj Close" in row else None,
                    volume=int(row["Volume"]) if not _is_nan(row["Volume"]) else None,
                )
            )
        return candles

    def get_metadata(self, ticker: str) -> MetadataDTO:
        import yfinance as yf

        try:
            info = yf.Ticker(ticker).info
        except Exception as exc:  # noqa: BLE001
            logger.warning("info failed for %s (%s); falling back to bare metadata", ticker, exc)
            info = {}

        if not info or info.get("symbol") is None and info.get("shortName") is None:
            # We can't tell "blocked" from "no such ticker" by the error alone, so
            # ask the endpoint that still works: if the symbol has candles it is
            # real, and a name-less profile beats failing the whole page.
            if self._has_candles(ticker):
                return MetadataDTO(ticker=ticker)
            raise InvalidTickerError(ticker)

        return MetadataDTO(
            ticker=ticker,
            company_name=info.get("longName") or info.get("shortName"),
            exchange=info.get("fullExchangeName") or info.get("exchange"),
            sector=info.get("sector"),
            currency=info.get("currency"),
            extra={
                "industry": info.get("industry"),
                "website": info.get("website"),
                "summary": info.get("longBusinessSummary"),
                "market_cap": info.get("marketCap"),
            },
        )

    def get_fundamentals(self, ticker: str) -> FundamentalsDTO:
        """Statements from the timeseries endpoint, which needs no crumb and so
        answers cloud hosts too. Analyst estimates only exist behind the
        authenticated profile endpoint; where that is refused they stay None."""
        with ThreadPoolExecutor(max_workers=3) as pool:
            statements = pool.submit(self.statements, ticker)
            profile = pool.submit(self._profile, ticker)
            currency = pool.submit(self._quote_currency, ticker)
            rows, info, quote_currency = statements.result(), profile.result(), currency.result()
        return self.build_fundamentals(ticker, rows, info, quote_currency)

    def build_fundamentals(
        self, ticker: str, rows: list[dict], info: dict, quote_currency: str | None
    ) -> FundamentalsDTO:
        values = parse_statements(rows)
        reported_in = values.get("statement_currency")
        return FundamentalsDTO(
            ticker=ticker,
            sector=info.get("sector"),
            fx_rate=self.fx_rate(reported_in, quote_currency),
            forward_pe=_number(info.get("forwardPE")),
            trailing_eps=_number(info.get("trailingEps")),
            forward_eps=_number(info.get("forwardEps")),
            **values,
        )

    def statements(self, ticker: str) -> list[dict]:
        from urllib.parse import quote

        from curl_cffi import requests  # ships with yfinance

        types = (
            [f"trailing{k}" for k in _TRAILING]
            + [f"quarterly{k}" for k in (*_BALANCE, *_QUARTERLY)]
        )
        now = int(time.time())
        try:
            resp = requests.get(
                _STATEMENTS_URL + quote(ticker),
                params={
                    "symbol": ticker,
                    "type": ",".join(types),
                    "period1": now - 730 * _DAY,
                    "period2": now,
                },
                impersonate="chrome",
                timeout=15,
            )
            resp.raise_for_status()
            return resp.json()["timeseries"]["result"] or []
        except Exception as exc:  # noqa: BLE001
            raise ProviderError(f"statements fetch failed for {ticker}: {exc}") from exc

    def _profile(self, ticker: str) -> dict:
        import yfinance as yf

        try:
            info = yf.Ticker(ticker).info or {}
        except Exception as exc:  # noqa: BLE001
            logger.warning("info failed for %s (%s); no forward estimates", ticker, exc)
            info = {}
        if not info.get("sector"):
            try:
                quotes = yf.Search(ticker, max_results=5).quotes
                match = next((q for q in quotes if q.get("symbol") == ticker), {})
                info = {**info, "sector": match.get("sector")}
            except Exception as exc:  # noqa: BLE001
                logger.warning("sector lookup failed for %s: %s", ticker, exc)
        return info

    def _quote_currency(self, ticker: str) -> str | None:
        import yfinance as yf

        try:
            return yf.Ticker(ticker).fast_info.currency
        except Exception:  # noqa: BLE001
            return None

    def fx_rate(self, source: str | None, target: str | None) -> float | None:
        if not source or not target:
            return None
        target = _MINOR_UNITS.get(target, target)
        if source == target:
            return 1.0
        try:
            candles = self.get_candles(f"{source}{target}=X", period="5d", interval="1d")
        except ProviderError as exc:
            logger.warning("no %s/%s rate: %s", source, target, exc)
            return None
        return candles[-1].close if candles else None

    # --- candle-derived fallbacks -------------------------------------------
    # These exist so a refused quote/profile endpoint degrades to "yesterday's
    # official close" instead of an error page. Anything the chart endpoint
    # can't tell us (market cap, 52-week range, live intraday price) is left
    # None, which every consumer already handles.

    def _recent_daily_candles(self, ticker: str) -> list[CandleDTO]:
        """Last few daily bars, or [] if even the chart endpoint is unavailable."""
        try:
            return self.get_candles(ticker, period="1mo", interval="1d")
        except ProviderError as exc:
            logger.warning("candle fallback failed for %s: %s", ticker, exc)
            return []

    def _has_candles(self, ticker: str) -> bool:
        return bool(self._recent_daily_candles(ticker))

    def _quote_from_candles(self, ticker: str) -> QuoteDTO:
        """Build a quote from the most recent daily bar.

        `as_of` is the bar's own timestamp, not now(): the price is a close, and
        stamping it with the current time would misrepresent a stale figure as
        live. Callers surface that timestamp, so the staleness stays visible.
        """
        candles = self._recent_daily_candles(ticker)
        if not candles:
            # Neither the quote endpoint nor the chart endpoint knows this
            # symbol — at that point "invalid ticker" is the honest answer.
            raise InvalidTickerError(ticker)

        latest = candles[-1]
        prev = candles[-2].close if len(candles) > 1 else None
        change = (latest.close - prev) if prev else None
        change_pct = (change / prev * 100) if (change is not None and prev) else None

        window = candles[-252:]
        return QuoteDTO(
            ticker=ticker,
            price=latest.close,
            previous_close=prev,
            change=change,
            change_percent=change_pct,
            open=latest.open,
            day_high=latest.high,
            day_low=latest.low,
            volume=latest.volume,
            market_cap=None,
            fifty_two_week_high=max(c.high for c in window),
            fifty_two_week_low=min(c.low for c in window),
            currency=None,
            exchange=None,
            as_of=latest.timestamp,
        )

    def get_news(self, ticker: str, limit: int = 10) -> list[NewsItemDTO]:
        import yfinance as yf

        try:
            raw = yf.Ticker(ticker).news or []
        except Exception as exc:  # noqa: BLE001
            logger.warning("news feed failed for %s (%s); trying search", ticker, exc)
            raw = []
        if not raw:
            # Search runs on a different endpoint and carries headlines too,
            # some only loosely related, so keep those that name the ticker.
            try:
                found = yf.Search(ticker, max_results=1, news_count=limit * 2).news
                raw = [n for n in found if ticker in (n.get("relatedTickers") or [])]
            except Exception as exc:  # noqa: BLE001
                logger.warning("search news failed for %s: %s", ticker, exc)
                return []

        items: list[NewsItemDTO] = []
        for entry in raw[:limit]:
            # yfinance 1.x nests fields under "content"; older versions are flat.
            c = entry.get("content", entry)
            title = c.get("title")
            if not title:
                continue
            provider = c.get("provider") or {}
            url = (c.get("canonicalUrl") or {}).get("url") or c.get("link")
            items.append(
                NewsItemDTO(
                    title=title,
                    publisher=provider.get("displayName") or c.get("publisher"),
                    url=url,
                    published_at=_parse_news_time(c),
                    summary=c.get("summary"),
                )
            )
        return items


def parse_statements(rows: list[dict], today: date | None = None) -> dict:
    """Pick the latest figures out of a timeseries response.

    Figures older than about 15 months are ignored: a line the company has
    stopped reporting must read as missing, not as current.
    """
    today = today or datetime.now(UTC).date()
    series: dict[str, list[tuple[date, float, str | None]]] = {}
    for row in rows:
        name = (row.get("meta", {}).get("type") or [None])[0]
        points = [
            (date.fromisoformat(p["asOfDate"]), p["reportedValue"]["raw"], p.get("currencyCode"))
            for p in row.get(name) or []
            if p and _number((p.get("reportedValue") or {}).get("raw")) is not None
        ]
        if name and points:
            series[name] = sorted(points)

    out: dict = {}
    dates: list[date] = []

    def latest(name: str) -> tuple[date, float] | None:
        points = series.get(name)
        if not points or (today - points[-1][0]).days > 460:
            return None
        when, value, currency = points[-1]
        dates.append(when)
        out.setdefault("statement_currency", currency)
        return when, float(value)

    for prefix, fields in (("trailing", _TRAILING), ("quarterly", _BALANCE)):
        for line, field in fields.items():
            found = latest(prefix + line)
            if found:
                out[field] = found[1]
    for line, field in _QUARTERLY.items():
        found = latest("quarterly" + line)
        if not found:
            continue
        out[field] = found[1]
        for when, value, _ in series["quarterly" + line]:
            if abs((found[0] - when).days - 365) <= 20:
                out[f"{field}_year_ago"] = float(value)

    # Cash flow statements show dividends as an outflow, interest varies in sign.
    for field in ("dividends_paid", "interest_expense"):
        if field in out:
            out[field] = abs(out[field])
    if dates:
        out["as_of"] = max(dates).isoformat()
    return out


def _number(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, int | float) or _is_nan(value):
        return None
    return float(value)


def _parse_news_time(content: dict) -> datetime | None:
    pub = content.get("pubDate") or content.get("displayTime")
    if isinstance(pub, str):
        try:
            return datetime.fromisoformat(pub.replace("Z", "+00:00"))
        except ValueError:
            return None
    epoch = content.get("providerPublishTime")
    if isinstance(epoch, int | float):
        return datetime.fromtimestamp(epoch, tz=UTC)
    return None


def _is_nan(value: object) -> bool:
    return value != value  # NaN is the only value not equal to itself
