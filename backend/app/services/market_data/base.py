"""The market-data provider contract.

Everything above this layer (services, routers) depends ONLY on this interface
and these DTOs — never on yfinance or any specific vendor. That is what lets us
swap yfinance (dev) for Polygon/Finnhub (prod) without touching the rest of the app.
"""

import re
from abc import ABC, abstractmethod
from datetime import datetime

from pydantic import BaseModel, field_validator

# --- Data Transfer Objects: the normalized shapes every provider must return ---


class SearchResultDTO(BaseModel):
    symbol: str
    name: str | None = None
    exchange: str | None = None
    type: str | None = None  # EQUITY, ETF, etc.


class QuoteDTO(BaseModel):
    ticker: str
    price: float
    previous_close: float | None = None
    change: float | None = None
    change_percent: float | None = None
    open: float | None = None
    day_high: float | None = None
    day_low: float | None = None
    volume: int | None = None
    market_cap: float | None = None
    fifty_two_week_high: float | None = None
    fifty_two_week_low: float | None = None
    currency: str | None = None
    exchange: str | None = None
    as_of: datetime


class CandleDTO(BaseModel):
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    adj_close: float | None = None
    volume: int | None = None


class MetadataDTO(BaseModel):
    ticker: str
    company_name: str | None = None
    exchange: str | None = None
    sector: str | None = None
    currency: str | None = None
    extra: dict = {}


class FundamentalsDTO(BaseModel):
    """Figures from a company's reported statements, in the statement currency.

    Flows (revenue, income, cash flow) are trailing twelve months; balance
    sheet items are the latest quarter. None means not reported, never zero.
    `fx_rate` converts the statement currency into the quote currency's major
    unit (pounds, not pence) and is None when no rate could be found.
    """

    ticker: str
    sector: str | None = None
    statement_currency: str | None = None
    fx_rate: float | None = None
    as_of: str | None = None  # period end of the latest statements

    revenue: float | None = None
    gross_profit: float | None = None
    operating_income: float | None = None
    ebit: float | None = None
    ebitda: float | None = None
    net_income: float | None = None
    interest_expense: float | None = None
    free_cash_flow: float | None = None
    dividends_paid: float | None = None  # positive

    common_equity: float | None = None
    preferred_equity: float | None = None
    minority_interest: float | None = None
    total_assets: float | None = None
    total_debt: float | None = None
    cash: float | None = None
    current_assets: float | None = None
    current_liabilities: float | None = None
    inventory: float | None = None

    # Latest quarter and the same quarter a year earlier.
    quarter_revenue: float | None = None
    quarter_revenue_year_ago: float | None = None
    quarter_net_income: float | None = None
    quarter_net_income_year_ago: float | None = None

    # Built on analyst estimates, so only a vendor can supply them.
    forward_pe: float | None = None
    trailing_eps: float | None = None
    forward_eps: float | None = None

    @property
    def has_statements(self) -> bool:
        return self.net_income is not None or self.total_assets is not None


# Publishers separate headline clauses with " -- ", " — " or " – ". One dash
# introduces a second clause, which a colon does just as well; a pair wraps an
# aside, which commas do. Either way the UI stays free of dashes.
_CLAUSE_DASH = re.compile(r"\s+(?:--+|—|–)\s+")


def tidy_headline(text: str) -> str:
    text = text.strip()
    joiner = ", " if len(_CLAUSE_DASH.findall(text)) == 2 else ": "
    text = _CLAUSE_DASH.sub(joiner, text)
    return re.sub(r"\s{2,}", " ", text)


class NewsItemDTO(BaseModel):
    title: str
    publisher: str | None = None
    url: str | None = None
    published_at: datetime | None = None
    summary: str | None = None

    @field_validator("title", "summary")
    @classmethod
    def _tidy(cls, value: str | None) -> str | None:
        return tidy_headline(value) if value else value


# --- Errors the rest of the app catches and maps to HTTP responses ---


class ProviderError(Exception):
    """The upstream data source failed (network, rate limit, bad response)."""


class InvalidTickerError(Exception):
    """The ticker doesn't exist or isn't a valid symbol."""


# --- The interface every provider implements ---


class MarketDataProvider(ABC):
    name: str = "base"

    @abstractmethod
    def search(self, query: str, limit: int = 10) -> list[SearchResultDTO]:
        """Autocomplete-style ticker search."""

    @abstractmethod
    def get_quote(self, ticker: str) -> QuoteDTO:
        """Latest price snapshot. Raises InvalidTickerError / ProviderError."""

    @abstractmethod
    def get_candles(self, ticker: str, period: str, interval: str) -> list[CandleDTO]:
        """Historical OHLCV bars. `period`/`interval` use yfinance-style codes."""

    @abstractmethod
    def get_metadata(self, ticker: str) -> MetadataDTO:
        """Company/instrument metadata. Raises InvalidTickerError / ProviderError."""

    def get_fundamentals(self, ticker: str) -> FundamentalsDTO:
        """Reported financials. Empty for funds and for vendors without them.
        Raises ProviderError when the source could not be reached."""
        return FundamentalsDTO(ticker=ticker)

    @abstractmethod
    def get_news(self, ticker: str, limit: int = 10) -> list[NewsItemDTO]:
        """Recent news headlines. Returns [] if none/unavailable (never raises)."""
