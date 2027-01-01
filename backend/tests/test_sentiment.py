from app.services import sentiment_service
from app.services.market_data.fake_provider import FakeProvider
from app.services.sentiment import analyze, label_from_score, score_text
from tests.conftest import InMemoryRedis


def test_positive_headline_scores_positive() -> None:
    s = score_text("Company beats earnings as revenue surges to record high")
    assert s > 0
    assert label_from_score(s) == "positive"


def test_negative_headline_scores_negative() -> None:
    s = score_text("Stock plunges after company misses targets amid lawsuit")
    assert s < 0
    assert label_from_score(s) == "negative"


def test_neutral_headline() -> None:
    assert label_from_score(score_text("Company to report earnings next week")) == "neutral"


def test_negation_flips_sentiment() -> None:
    # "not strong" should not be read as positive.
    assert score_text("Company is not strong") <= 0


def test_analyze_aggregates_counts_and_overall() -> None:
    titles = [
        "Revenue surges, shares rally to record high",  # positive
        "Stock plunges on weak guidance and losses",  # negative
        "Company to host investor day next month",  # neutral
    ]
    result = analyze(titles)
    assert result["counts"]["positive"] == 1
    assert result["counts"]["negative"] == 1
    assert -1 <= result["overall_score"] <= 1
    assert result["overall_label"] in {"positive", "negative", "neutral", "mixed"}


def test_fake_provider_news_is_deterministic() -> None:
    a = FakeProvider().get_news("AAPL")
    b = FakeProvider().get_news("AAPL")
    assert [n.title for n in a] == [n.title for n in b]
    assert len(a) > 0


class RecordingSession:
    """Notes the order of writes, without a database."""

    def __init__(self) -> None:
        self.writes: list[str] = []

    def execute(self, statement) -> None:  # noqa: ANN001
        self.writes.append(statement.table.name)

    def add(self, row) -> None:  # noqa: ANN001
        self.writes.append(row.__tablename__)

    def commit(self) -> None:
        pass


def test_snapshot_creates_its_stock_row_first() -> None:
    db = RecordingSession()
    sentiment_service.get_sentiment(db, InMemoryRedis(), FakeProvider(), "AAPL")
    assert db.writes == ["stocks", "sentiment_snapshots"]


def test_unknown_ticker_without_news_stores_nothing() -> None:
    class NoNews(FakeProvider):
        def get_news(self, ticker: str, limit: int = 10) -> list:
            return []

    db = RecordingSession()
    result = sentiment_service.get_sentiment(db, InMemoryRedis(), NoNews(), "ZZZZQQ")
    assert result["headline_count"] == 0
    assert db.writes == []
