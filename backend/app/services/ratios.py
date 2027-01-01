"""Company ratios and their verdicts. Pure functions, no I/O.

Each ratio is computed from reported statements and the live market value,
then ranked against real companies in the same sector (ratio_benchmarks.json,
built by scripts/build_ratio_benchmarks.py). The rank is expressed so that
higher is always better: a P/E lower than 80% of peers scores 80. The top
third reads bullish, the bottom third bearish, the middle neutral.

A rank alone can mislead, so a few rules sit on top of it:
- A loss or negative equity makes a price multiple meaningless. Losses read
  bearish; negative equity leaves the ratio unrated. Neither can look "cheap".
- Beating weak peers is not good news by itself: a negative margin, return or
  growth rate, or a payout above earnings, is capped below bullish.
- Ratios that have no meaning for banks, insurers or property companies are
  left unrated for them.
"""

from bisect import bisect_left, bisect_right
from collections.abc import Callable
from dataclasses import dataclass

from app.services.market_data.base import FundamentalsDTO

BULLISH_FROM = 200 / 3
BEARISH_TO = 100 / 3
# The averages behind group and overall verdicts bunch toward 50, so they
# need less distance from the middle than a single ratio does.
OVERALL_BULLISH_FROM = 60.0
OVERALL_BEARISH_TO = 40.0
MIN_RATED = 5

FINANCIAL = "Financial Services"
REAL_ESTATE = "Real Estate"

GROUPS = {
    "valuation": "Valuation",
    "profitability": "Profitability",
    "growth": "Growth",
    "health": "Financial health",
    "dividends": "Dividends",
}
# Paying a dividend is a policy, not a strength, so it is rated but does not
# move the overall score.
SCORED_GROUPS = ("valuation", "profitability", "growth", "health")


@dataclass(frozen=True)
class Spec:
    key: str
    group: str
    label: str
    description: str
    unit: str
    higher_is_better: bool


SPECS = [
    Spec("pe", "valuation", "P/E", "Market value per unit of yearly profit", "multiple", False),
    Spec("forward_pe", "valuation", "Forward P/E", "Price against the profit analysts expect next year", "multiple", False),  # noqa: E501
    Spec("peg", "valuation", "PEG", "P/E against the profit growth analysts expect next year", "multiple", False),  # noqa: E501
    Spec("pb", "valuation", "P/B", "Market value against net assets", "multiple", False),
    Spec("ps", "valuation", "P/S", "Market value per unit of yearly sales", "multiple", False),
    Spec("ev_ebitda", "valuation", "EV/EBITDA", "Whole-company value, debt included, against operating earnings", "multiple", False),  # noqa: E501
    Spec("fcf_yield", "valuation", "Free cash flow yield", "Spare cash generated as a share of market value", "percent", True),  # noqa: E501
    Spec("roe", "profitability", "Return on equity", "Profit earned on shareholders' money", "percent", True),  # noqa: E501
    Spec("roa", "profitability", "Return on assets", "Profit earned on everything the company owns", "percent", True),  # noqa: E501
    Spec("gross_margin", "profitability", "Gross margin", "Sales left after the cost of what was sold", "percent", True),  # noqa: E501
    Spec("operating_margin", "profitability", "Operating margin", "Sales left after running the business", "percent", True),  # noqa: E501
    Spec("net_margin", "profitability", "Net margin", "Sales left as final profit", "percent", True),  # noqa: E501
    Spec("revenue_growth", "growth", "Revenue growth", "Latest quarter against the same quarter last year", "percent", True),  # noqa: E501
    Spec("earnings_growth", "growth", "Earnings growth", "Latest quarterly profit against the same quarter last year", "percent", True),  # noqa: E501
    Spec("current_ratio", "health", "Current ratio", "Short-term assets against bills due within a year", "multiple", True),  # noqa: E501
    Spec("quick_ratio", "health", "Quick ratio", "The current ratio without counting inventory", "multiple", True),  # noqa: E501
    Spec("debt_to_equity", "health", "Debt to equity", "Borrowing against shareholders' money", "multiple", False),  # noqa: E501
    Spec("interest_coverage", "health", "Interest coverage", "How many times over profit covers interest", "multiple", True),  # noqa: E501
    Spec("dividend_yield", "dividends", "Dividend yield", "Yearly dividends as a share of market value", "percent", True),  # noqa: E501
    Spec("payout_ratio", "dividends", "Payout ratio", "Share of profit paid out as dividends", "percent", False),  # noqa: E501
]

_NOT_FOR_FINANCIALS = {
    "ev_ebitda", "fcf_yield", "gross_margin", "operating_margin", "current_ratio",
    "quick_ratio", "debt_to_equity", "interest_coverage",
}  # fmt: skip


@dataclass(frozen=True)
class Value:
    """A computed ratio, or why there is none. `forced` overrides the rank."""

    value: float | None = None
    missing: str | None = None
    forced: tuple[str, str] | None = None  # (verdict, reason)


def compute(f: FundamentalsDTO, market_cap: float | None) -> dict[str, Value]:
    """Every ratio for one company. `market_cap` is in the quote currency's
    major unit; statement figures are converted to it before being compared."""
    cap = market_cap / f.fx_rate if market_cap and f.fx_rate else None
    not_reported = Value(missing="Not reported by the company.")
    no_cap = Value(missing="Needs a live market value, which is unavailable right now.")
    loss = Value(forced=("bearish", "The company lost money over the last twelve months."))
    negative_equity = Value(missing="Net assets are negative, so this ratio has no meaning.")
    no_estimate = Value(missing="Analyst estimates are unavailable for this company right now.")

    def multiple(denominator: float | None, when_negative: Value) -> Value:
        if denominator is None:
            return not_reported
        if denominator <= 0:
            return when_negative
        return Value(cap / denominator) if cap else no_cap

    def share(numerator: float | None, denominator: float | None, scale: float = 100) -> Value:
        if numerator is None or denominator is None or denominator <= 0:
            return not_reported
        return Value(numerator / denominator * scale)

    def growth(now: float | None, before: float | None) -> Value:
        if now is None or before is None:
            return not_reported
        if before <= 0:
            if now > 0:
                return Value(forced=("bullish", "Moved from a loss to a profit within a year."))
            return Value(forced=("bearish", "Losing money now and in the same quarter last year."))
        return Value((now / before - 1) * 100)

    def estimate(value: float | None) -> Value:
        if value is None:
            return no_estimate
        if value <= 0:
            return Value(forced=("bearish", "Analysts expect a loss."))
        return Value(value)

    def peg() -> Value:
        if f.trailing_eps is None or f.forward_eps is None or f.forward_pe is None:
            return no_estimate
        if f.trailing_eps <= 0:
            return Value(missing="Needs a profit over the last twelve months.")
        if f.forward_eps <= f.trailing_eps:
            return Value(forced=("bearish", "Analysts expect profit to stall or shrink."))
        price = f.forward_pe * f.forward_eps
        return Value(price / f.trailing_eps / ((f.forward_eps / f.trailing_eps - 1) * 100))

    equity = f.common_equity
    on_equity = negative_equity if equity is not None and equity <= 0 else None

    out: dict[str, Value] = {
        "pe": multiple(f.net_income, loss),
        "forward_pe": estimate(f.forward_pe),
        "peg": peg(),
        "pb": multiple(equity, negative_equity),
        "ps": multiple(f.revenue, not_reported),
        "roe": on_equity or share(f.net_income, equity),
        "roa": share(f.net_income, f.total_assets),
        "gross_margin": share(f.gross_profit, f.revenue),
        "operating_margin": share(f.operating_income, f.revenue),
        "net_margin": share(f.net_income, f.revenue),
        "revenue_growth": growth(f.quarter_revenue, f.quarter_revenue_year_ago),
        "earnings_growth": growth(f.quarter_net_income, f.quarter_net_income_year_ago),
        "current_ratio": share(f.current_assets, f.current_liabilities, 1),
        "debt_to_equity": on_equity or share(f.total_debt, equity, 1),
    }

    if f.ebitda is None or f.total_debt is None or f.cash is None:
        out["ev_ebitda"] = not_reported
    elif f.ebitda <= 0:
        out["ev_ebitda"] = Value(forced=("bearish", "Operating earnings are negative."))
    elif not cap:
        out["ev_ebitda"] = no_cap
    else:
        claims = f.total_debt + (f.minority_interest or 0) + (f.preferred_equity or 0)
        enterprise_value = cap + claims - f.cash
        out["ev_ebitda"] = (
            Value(enterprise_value / f.ebitda)
            if enterprise_value > 0
            else Value(missing="Cash exceeds the value of the company, so this has no meaning.")
        )

    if f.free_cash_flow is None:
        out["fcf_yield"] = not_reported
    else:
        out["fcf_yield"] = Value(f.free_cash_flow / cap * 100) if cap else no_cap

    liquid = None if f.current_assets is None else f.current_assets - (f.inventory or 0)
    out["quick_ratio"] = share(liquid, f.current_liabilities, 1)

    if f.ebit is None or not f.interest_expense:
        out["interest_coverage"] = Value(missing="No interest cost reported.")
    else:
        out["interest_coverage"] = Value(f.ebit / f.interest_expense)

    if not f.dividends_paid:
        none_paid = Value(missing="No dividend paid in the last twelve months.")
        out["dividend_yield"] = out["payout_ratio"] = none_paid
    else:
        out["dividend_yield"] = Value(f.dividends_paid / cap * 100) if cap else no_cap
        if f.net_income is None:
            out["payout_ratio"] = not_reported
        elif f.net_income <= 0:
            out["payout_ratio"] = Value(
                forced=("bearish", "Paying a dividend while losing money.")
            )
        else:
            out["payout_ratio"] = share(f.dividends_paid, f.net_income)

    if f.sector == REAL_ESTATE and f.dividends_paid:
        # Depreciation shrinks their accounting profit but not the cash they
        # distribute; the typical one "pays out" more than 100%.
        out["payout_ratio"] = Value(
            missing="Property companies pay from cash flow, not accounting profit."
        )
    if f.sector == FINANCIAL and f.current_assets is None:
        for key in _NOT_FOR_FINANCIALS:
            out[key] = Value(missing="Not meaningful for banks and insurers.")
    return out


def percentile(value: float, quantiles: list[float]) -> float:
    """Where `value` falls among evenly spaced peer quantiles, 0-100, with
    linear interpolation. Tied quantiles resolve to the middle of the tie."""
    last = len(quantiles) - 1
    if value < quantiles[0]:
        return 0.0
    if value > quantiles[-1]:
        return 100.0
    left, right = bisect_left(quantiles, value), bisect_right(quantiles, value)
    if right > left:
        return (left + right - 1) / 2 / last * 100
    low, high = quantiles[left - 1], quantiles[left]
    return (left - 1 + (value - low) / (high - low)) / last * 100


def _verdict(score: float, bullish_from: float, bearish_to: float) -> str:
    if score >= bullish_from:
        return "bullish"
    return "bearish" if score <= bearish_to else "neutral"


# Ratios where being negative rules out a bullish reading.
_CAPPED_WHEN_NEGATIVE = {
    "roe", "roa", "gross_margin", "operating_margin", "net_margin", "fcf_yield",
    "revenue_growth", "earnings_growth",
}  # fmt: skip


def rate(spec: Spec, item: Value, quantiles: list[float] | None, peers: str) -> dict:
    """One ratio in the API's shape: value, rank, verdict and the reason."""
    base = {
        "key": spec.key,
        "label": spec.label,
        "description": spec.description,
        "unit": spec.unit,
        "value": None if item.value is None else round(item.value, 2),
        "verdict": None,
        "percentile": None,
        "peer_median": None,
    }
    if quantiles:
        base["peer_median"] = round(quantiles[len(quantiles) // 2], 2)
    if item.forced:
        verdict, reason = item.forced
        score = 100.0 if verdict == "bullish" else 0.0
        return {**base, "verdict": verdict, "percentile": score, "reason": reason}
    if item.value is None:
        return {**base, "reason": item.missing or "Unavailable."}
    if not quantiles:
        return {**base, "reason": "Too few peers report this to compare against."}

    rank = percentile(item.value, quantiles)
    score = rank if spec.higher_is_better else 100 - rank
    verdict = _verdict(score, BULLISH_FROM, BEARISH_TO)
    word = "Higher" if spec.higher_is_better else "Lower"
    reason = f"{word} is better. Beats {score:.0f}% of {peers}."

    if spec.key in _CAPPED_WHEN_NEGATIVE and item.value < 0 and verdict == "bullish":
        verdict, score = "neutral", 50.0
        reason = f"Better than most {peers}, but still negative."
    elif spec.key == "payout_ratio" and item.value > 100:
        verdict, score = "bearish", 0.0
        reason = "Pays out more than it earns, which is hard to sustain."
    elif spec.key == "interest_coverage" and item.value < 1:
        verdict, score = "bearish", 0.0
        reason = "Operating profit does not cover the interest bill."
    return {**base, "verdict": verdict, "percentile": round(score, 1), "reason": reason}


def analyse(
    f: FundamentalsDTO,
    market_cap: float | None,
    quantiles_for: Callable[[str], list[float] | None],
    peers: str,
) -> dict:
    """Rate every ratio, then roll them up. Each scored group counts equally,
    so seven valuation ratios cannot outvote two growth ones."""
    values = compute(f, market_cap)
    groups, counts = [], {"bullish": 0, "neutral": 0, "bearish": 0}
    for key, label in GROUPS.items():
        rated = [
            rate(s, values[s.key], quantiles_for(s.key), peers) for s in SPECS if s.group == key
        ]
        scores = [r["percentile"] for r in rated if r["verdict"]]
        for r in rated:
            if r["verdict"]:
                counts[r["verdict"]] += 1
        score = sum(scores) / len(scores) if scores else None
        groups.append(
            {
                "key": key,
                "label": label,
                "score": None if score is None else round(score, 1),
                "verdict": None
                if score is None
                else _verdict(score, OVERALL_BULLISH_FROM, OVERALL_BEARISH_TO),
                "ratios": rated,
            }
        )

    scored = [g["score"] for g in groups if g["key"] in SCORED_GROUPS and g["score"] is not None]
    overall = sum(scored) / len(scored) if scored and sum(counts.values()) >= MIN_RATED else None
    return {
        "groups": groups,
        "counts": counts,
        "score": None if overall is None else round(overall, 1),
        "overall": None
        if overall is None
        else _verdict(overall, OVERALL_BULLISH_FROM, OVERALL_BEARISH_TO),
    }
