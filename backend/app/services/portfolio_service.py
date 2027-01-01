"""Paper trading: one cash account per user, fills at the live quote.

Everything money-shaped is a Decimal from the moment the quote is read until
the row is written; floats appear only in the dict handed to the response
schema. Orders are sized in shares or in money, and a sell is allowed to close
a position exactly even when the client rounds the share count on its way in.
"""

import logging
import uuid
from bisect import bisect_right
from datetime import UTC, date, datetime, time
from decimal import ROUND_DOWN, ROUND_HALF_UP, Decimal

from redis import Redis
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.portfolio import Portfolio, Position, Trade
from app.db.models.stock import Stock
from app.services import stock_service
from app.services.market_data.base import MarketDataProvider, ProviderError

logger = logging.getLogger(__name__)

STARTING_CASH = Decimal("100000")
# Smallest order the ledger accepts. Fractional shares are allowed, dust is not.
MIN_QUANTITY = Decimal("0.000001")

_CENTS = Decimal("0.0001")
_SHARES = Decimal("0.000001")

DISCLAIMER = (
    "Paper trading with simulated money. Fills use delayed quotes and ignore "
    "fees, slippage and market hours. Educational only, not financial advice."
)


class TradeError(Exception):
    """An order the account cannot honour. The message is safe to show."""


class InsufficientFundsError(TradeError):
    def __init__(self, cost: Decimal, cash: Decimal) -> None:
        super().__init__(f"Order costs {cost:,.2f} but only {cash:,.2f} cash is available")


class InsufficientSharesError(TradeError):
    def __init__(self, ticker: str, wanted: Decimal, held: Decimal) -> None:
        super().__init__(f"Cannot sell {wanted:f} {ticker}: holding {held:f}")


def get_or_create(db: Session, user_id: uuid.UUID) -> Portfolio:
    portfolio = db.execute(
        select(Portfolio).where(Portfolio.user_id == user_id)
    ).scalar_one_or_none()
    if portfolio is None:
        portfolio = Portfolio(user_id=user_id, cash=STARTING_CASH, starting_cash=STARTING_CASH)
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)
    return portfolio


def summary(db: Session, redis: Redis, provider: MarketDataProvider, user_id: uuid.UUID) -> dict:
    portfolio = get_or_create(db, user_id)
    rows = db.execute(
        select(Position, Stock.company_name, Stock.currency)
        .join(Stock, Stock.ticker == Position.ticker)
        .where(Position.portfolio_id == portfolio.id)
        .order_by(Position.opened_at)
    ).all()

    today = _todays_activity(db, portfolio.id)
    positions: list[dict] = []
    market_value = Decimal(0)
    cost_basis = Decimal(0)
    day_change = sum((t["realized"] for t in today.values()), Decimal(0))
    for position, company_name, currency in rows:
        price, change, stale = _mark(redis, provider, position)
        value = (position.quantity * price).quantize(_CENTS)
        basis = (position.quantity * position.avg_cost).quantize(_CENTS)
        pnl = value - basis
        pos_day = _day_change(position, price, change, today.get(position.ticker))
        market_value += value
        cost_basis += basis
        if pos_day is not None:
            day_change += pos_day
        positions.append(
            {
                "ticker": position.ticker,
                "company_name": company_name,
                "currency": currency,
                "quantity": float(position.quantity),
                "avg_cost": float(position.avg_cost),
                "price": float(price),
                "price_stale": stale,
                "cost_basis": float(basis),
                "market_value": float(value),
                "unrealized_pnl": float(pnl),
                "unrealized_pnl_pct": _pct(pnl, basis),
                "day_change": float(pos_day) if pos_day is not None else None,
                "day_change_pct": (_pct(pos_day, value - pos_day) if pos_day is not None else None),
                "weight": 0.0,
            }
        )

    equity = portfolio.cash + market_value
    for item in positions:
        item["weight"] = _pct(Decimal(str(item["market_value"])), equity)

    realized_pnl = db.execute(
        select(func.sum(Trade.realized_pnl)).where(Trade.portfolio_id == portfolio.id)
    ).scalar_one() or Decimal(0)
    total_return = equity - portfolio.starting_cash

    return {
        "cash": float(portfolio.cash),
        "starting_cash": float(portfolio.starting_cash),
        "equity": float(equity),
        "market_value": float(market_value),
        "unrealized_pnl": float(market_value - cost_basis),
        "realized_pnl": float(realized_pnl),
        "total_return": float(total_return),
        "total_return_pct": _pct(total_return, portfolio.starting_cash),
        "day_change": float(day_change),
        "day_change_pct": _pct(day_change, equity - day_change),
        "positions": positions,
        "as_of": datetime.now(UTC).isoformat(),
        "reset_at": portfolio.reset_at.isoformat() if portfolio.reset_at else None,
        "disclaimer": DISCLAIMER,
    }


def trade(
    db: Session,
    redis: Redis,
    provider: MarketDataProvider,
    user_id: uuid.UUID,
    raw_ticker: str,
    side: str,
    quantity: Decimal | None = None,
    amount: Decimal | None = None,
) -> dict:
    """Fill an order at the current quote and record it in the ledger."""
    quote = stock_service.get_quote(redis, provider, raw_ticker)
    ticker = stock_service.ensure_stock(db, quote["ticker"])
    price = Decimal(str(quote["price"])).quantize(_CENTS)

    if quantity is None:
        assert amount is not None
        quantity = (amount / price).quantize(_SHARES, rounding=ROUND_DOWN)
    quantity = quantity.quantize(_SHARES)
    if quantity < MIN_QUANTITY:
        raise TradeError("Order is too small to fill")

    # The row lock serialises two orders from the same account, so a double
    # submit cannot spend the same cash twice.
    portfolio = get_or_create(db, user_id)
    portfolio = db.execute(
        select(Portfolio).where(Portfolio.id == portfolio.id).with_for_update()
    ).scalar_one()
    position = db.execute(
        select(Position).where(Position.portfolio_id == portfolio.id, Position.ticker == ticker)
    ).scalar_one_or_none()

    realized: Decimal | None = None
    if side == "buy":
        _buy(portfolio, position, ticker, quantity, price, db)
    else:
        quantity, realized = _sell(portfolio, position, ticker, quantity, price, db)

    fill = Trade(
        portfolio_id=portfolio.id,
        ticker=ticker,
        side=side,
        quantity=quantity,
        price=price,
        realized_pnl=realized,
    )
    db.add(fill)
    db.commit()
    db.refresh(fill)
    return _trade_dict(fill)


def _buy(
    portfolio: Portfolio,
    position: Position | None,
    ticker: str,
    quantity: Decimal,
    price: Decimal,
    db: Session,
) -> None:
    cost = (quantity * price).quantize(_CENTS)
    if cost > portfolio.cash:
        raise InsufficientFundsError(cost, portfolio.cash)
    portfolio.cash -= cost
    if position is None:
        db.add(
            Position(portfolio_id=portfolio.id, ticker=ticker, quantity=quantity, avg_cost=price)
        )
        return
    held = position.quantity
    position.avg_cost = ((held * position.avg_cost + cost) / (held + quantity)).quantize(
        _CENTS, rounding=ROUND_HALF_UP
    )
    position.quantity = held + quantity


def _sell(
    portfolio: Portfolio,
    position: Position | None,
    ticker: str,
    quantity: Decimal,
    price: Decimal,
    db: Session,
) -> tuple[Decimal, Decimal]:
    held = position.quantity if position is not None else Decimal(0)
    # "Sell everything" arrives as a share count the client rounded to six
    # places; treat anything within one unit of the holding as the whole lot.
    if abs(quantity - held) <= _SHARES:
        quantity = held
    if position is None or quantity > held:
        raise InsufficientSharesError(ticker, quantity, held)

    proceeds = (quantity * price).quantize(_CENTS)
    realized = (proceeds - quantity * position.avg_cost).quantize(_CENTS)
    portfolio.cash += proceeds
    position.quantity = held - quantity
    if position.quantity == 0:
        db.delete(position)
    return quantity, realized


def list_trades(db: Session, user_id: uuid.UUID, limit: int = 50) -> list[dict]:
    portfolio = get_or_create(db, user_id)
    rows = (
        db.execute(
            select(Trade)
            .where(Trade.portfolio_id == portfolio.id)
            .order_by(Trade.executed_at.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return [_trade_dict(t) for t in rows]


def history(db: Session, redis: Redis, provider: MarketDataProvider, user_id: uuid.UUID) -> dict:
    """Account value over time, rebuilt by replaying the ledger against daily
    closes: the starting cash at the first fill, each market close since, and
    the live value now."""
    portfolio = get_or_create(db, user_id)
    trades = list(
        db.execute(
            select(Trade).where(Trade.portfolio_id == portfolio.id).order_by(Trade.executed_at)
        ).scalars()
    )
    start = portfolio.starting_cash
    if not trades:
        return {"starting_cash": float(start), "points": []}

    now = datetime.now(UTC)
    opened = trades[0].executed_at
    period = _period_covering((now - opened).days)
    closes: dict[str, tuple[list[date], list[float]]] = {}
    for ticker in {t.ticker for t in trades}:
        try:
            rows = stock_service.daily_closes(redis, provider, ticker, period)
        except ProviderError as exc:
            logger.warning("no closes for %s, holding it at its fill: %s", ticker, exc)
            rows = []
        closes[ticker] = ([d for d, _ in rows], [c for _, c in rows])

    points = [(opened, start)]
    cash = start
    held: dict[str, Decimal] = {}
    last_fill: dict[str, Decimal] = {}
    pending = iter(trades)
    upcoming = next(pending, None)
    days = sorted({d for dates, _ in closes.values() for d in dates})
    for day in days:
        # US markets close at 20:00 or 21:00 UTC depending on the season.
        close_at = datetime.combine(day, time(21), tzinfo=UTC)
        if close_at <= opened or day >= now.date():
            continue
        while upcoming is not None and upcoming.executed_at <= close_at:
            signed = upcoming.quantity if upcoming.side == "buy" else -upcoming.quantity
            cash -= (signed * upcoming.price).quantize(_CENTS)
            held[upcoming.ticker] = held.get(upcoming.ticker, Decimal(0)) + signed
            last_fill[upcoming.ticker] = upcoming.price
            upcoming = next(pending, None)
        equity = cash
        for ticker, quantity in held.items():
            if not quantity:
                continue
            dates, prices = closes[ticker]
            i = bisect_right(dates, day)
            price = Decimal(str(prices[i - 1])) if i else last_fill[ticker]
            equity += quantity * price
        points.append((close_at, equity))

    live = summary(db, redis, provider, user_id)["equity"]
    return {
        "starting_cash": float(start),
        "points": [
            *({"at": at.isoformat(), "equity": round(float(v), 2)} for at, v in points),
            {"at": now.isoformat(), "equity": round(live, 2)},
        ],
    }


def _period_covering(days: int) -> str:
    for limit, period in ((25, "1mo"), (175, "6mo"), (360, "1y")):
        if days <= limit:
            return period
    return "5y"


def reset(db: Session, user_id: uuid.UUID) -> None:
    """Wipe positions and the ledger and restore the starting balance."""
    portfolio = get_or_create(db, user_id)
    for model in (Position, Trade):
        for row in db.execute(select(model).where(model.portfolio_id == portfolio.id)).scalars():
            db.delete(row)
    portfolio.cash = portfolio.starting_cash
    portfolio.reset_at = datetime.now(UTC)
    db.commit()


def _day_change(
    position: Position, price: Decimal, change: Decimal | None, today: dict | None
) -> Decimal | None:
    """What this position made today, the way a brokerage counts it: shares
    held overnight move from yesterday's close, shares bought today move from
    their fill. Measuring a fresh position from the previous close would
    credit it with moves that happened before it existed."""
    bought = today["bought"] if today else Decimal(0)
    fresh = min(position.quantity, bought)
    overnight = position.quantity - fresh
    if overnight and change is None:
        return None
    result = overnight * (change or Decimal(0))
    if fresh and today:
        result += fresh * (price - today["vwap"])
    return result.quantize(_CENTS)


def _todays_activity(db: Session, portfolio_id: uuid.UUID) -> dict[str, dict]:
    """Per ticker: shares bought since midnight UTC with their volume-weighted
    fill price, and the gain realized on sales. UTC day, like the digest."""
    start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    rows = db.execute(
        select(Trade).where(Trade.portfolio_id == portfolio_id, Trade.executed_at >= start)
    ).scalars()
    out: dict[str, dict] = {}
    for t in rows:
        entry = out.setdefault(
            t.ticker, {"bought": Decimal(0), "spent": Decimal(0), "realized": Decimal(0)}
        )
        if t.side == "buy":
            entry["bought"] += t.quantity
            entry["spent"] += t.quantity * t.price
        elif t.realized_pnl is not None:
            entry["realized"] += t.realized_pnl
    for entry in out.values():
        entry["vwap"] = entry["spent"] / entry["bought"] if entry["bought"] else Decimal(0)
    return out


def _mark(
    redis: Redis, provider: MarketDataProvider, position: Position
) -> tuple[Decimal, Decimal | None, bool]:
    """Current price and day change for a position. A dead quote feed marks
    the position at cost rather than hiding it from the page."""
    try:
        quote = stock_service.get_quote(redis, provider, position.ticker)
    except ProviderError as exc:
        logger.warning("quote unavailable for %s: %s", position.ticker, exc)
        return position.avg_cost, None, True
    price = Decimal(str(quote["price"])).quantize(_CENTS)
    change = quote.get("change")
    return price, (Decimal(str(change)) if change is not None else None), False


def _pct(part: Decimal, whole: Decimal) -> float:
    if whole == 0:
        return 0.0
    return float((part / whole * 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _trade_dict(t: Trade) -> dict:
    return {
        "id": str(t.id),
        "ticker": t.ticker,
        "side": t.side,
        "quantity": float(t.quantity),
        "price": float(t.price),
        "total": float((t.quantity * t.price).quantize(_CENTS)),
        "realized_pnl": float(t.realized_pnl) if t.realized_pnl is not None else None,
        "executed_at": t.executed_at.isoformat() if t.executed_at else None,
    }
