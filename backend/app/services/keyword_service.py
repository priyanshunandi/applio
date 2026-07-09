from sqlalchemy.orm import Session
from app.models.app import Keyword, TrackedKeyword, App, RankRecord
from app.services.app_store import search_apps
import datetime
import math


async def research_keyword(term: str, country: str = "US") -> dict:
    results = await search_apps(term, country)

    popularity = len(results)
    total_ratings = sum(
        r.get("userRatingCount", 0) or 0 for r in results[:10]
    )
    avg_rating = 0
    if results[:10]:
        ratings = [r.get("averageUserRating", 0) or 0 for r in results[:10]]
        avg_rating = sum(ratings) / len(ratings)

    difficulty = min(100, round(total_ratings / 5000 * 100, 1))

    apps = []
    for i, r in enumerate(results[:25]):
        apps.append({
            "rank": i + 1,
            "app_id": str(r.get("trackId", "")),
            "name": r.get("trackName", ""),
            "developer": r.get("artistName", ""),
            "icon_url": r.get("artworkUrl100", ""),
            "rating": r.get("averageUserRating", 0),
            "rating_count": r.get("userRatingCount", 0),
            "price": r.get("formattedPrice", "free"),
        })

    return {
        "term": term,
        "country": country,
        "popularity": popularity,
        "difficulty": difficulty,
        "avg_rating": round(avg_rating, 2),
        "total_results": len(results),
        "apps": apps,
    }


async def get_suggestions(term: str, country: str = "US") -> list[str]:
    url = f"https://itunes.apple.com/search?term={term}&country={country.lower()}&entity=software&limit=5"
    import httpx
    async with httpx.AsyncClient() as client:
        r = await client.get(url)
        r.raise_for_status()
        data = r.json()
        return [item["trackName"] for item in data.get("results", [])]


def track_keyword(db: Session, app_id: int, keyword_id: int, country: str = "US") -> TrackedKeyword:
    existing = db.query(TrackedKeyword).filter(
        TrackedKeyword.app_id == app_id,
        TrackedKeyword.keyword_id == keyword_id,
        TrackedKeyword.country == country,
    ).first()
    if existing:
        return existing

    tracked = TrackedKeyword(
        app_id=app_id,
        keyword_id=keyword_id,
        country=country,
    )
    db.add(tracked)
    db.commit()
    db.refresh(tracked)
    return tracked


def record_rank(
    db: Session, tracked_keyword_id: int, app_id: int, keyword_id: int,
    rank: int, country: str = "US",
) -> RankRecord:
    record = RankRecord(
        tracked_keyword_id=tracked_keyword_id,
        app_id=app_id,
        keyword_id=keyword_id,
        rank=rank,
        country=country,
    )
    db.add(record)

    tk = db.query(TrackedKeyword).filter(TrackedKeyword.id == tracked_keyword_id).first()
    if tk:
        tk.current_rank = rank
        if tk.best_rank is None or rank < tk.best_rank:
            tk.best_rank = rank
        if tk.worst_rank is None or rank > tk.worst_rank:
            tk.worst_rank = rank

    db.commit()
    db.refresh(record)
    return record


def get_rank_history(db: Session, tracked_keyword_id: int, days: int = 30) -> list[dict]:
    cutoff = datetime.datetime.utcnow() - datetime.timedelta(days=days)
    records = (
        db.query(RankRecord)
        .filter(
            RankRecord.tracked_keyword_id == tracked_keyword_id,
            RankRecord.recorded_at >= cutoff,
        )
        .order_by(RankRecord.recorded_at)
        .all()
    )
    return [
        {"rank": r.rank, "date": r.recorded_at.isoformat()}
        for r in records
    ]
