from typing import Literal

from pydantic import BaseModel

Verdict = Literal["bullish", "neutral", "bearish"]


class RatioOut(BaseModel):
    key: str
    label: str
    description: str
    unit: Literal["multiple", "percent"]
    value: float | None
    verdict: Verdict | None  # None when the ratio is unavailable
    # Share of peers this company beats on the ratio, 0-100, higher is better.
    percentile: float | None
    peer_median: float | None
    reason: str


class RatioGroupOut(BaseModel):
    key: str
    label: str
    score: float | None  # mean percentile of its rated ratios
    verdict: Verdict | None
    ratios: list[RatioOut]


class RatiosOut(BaseModel):
    ticker: str
    available: bool
    message: str | None
    overall: Verdict | None
    score: float | None
    counts: dict[Verdict, int]
    groups: list[RatioGroupOut]
    peer_group: str | None
    peer_count: int | None
    peers_as_of: str | None
    statements_as_of: str | None
    note: str
