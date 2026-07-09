import datetime
import random

from sqlalchemy.orm import Session

from app.models.app import App, TrackedKeyword
from app.services.app_store import search_apps
from app.services.keyword_service import record_rank


async def find_app_rank(app_store_id: str, keyword: str, country: str = "US") -> int | None:
    results = await search_apps(keyword, country, limit=200)
    for i, r in enumerate(results):
        if str(r.get("trackId", "")) == str(app_store_id):
            return i + 1
    return None


async def refresh_tracked_keyword_rank(db: Session, tk: TrackedKeyword) -> int | None:
    from app.models.app import Keyword

    app = db.query(App).filter(App.id == tk.app_id).first()
    if not app:
        return None

    keyword = db.query(Keyword).filter(Keyword.id == tk.keyword_id).first()
    keyword_term = keyword.term if keyword else None
    if not keyword_term:
        return None

    rank = await find_app_rank(app.app_id, keyword_term, tk.country)
    if rank is None:
        return None

    if tk.initial_rank is None:
        tk.initial_rank = rank

    record_rank(db, tk.id, tk.app_id, tk.keyword_id, rank, tk.country)
    return rank


async def refresh_app_ranks(db: Session, app_id: int) -> dict:
    tracked = (
        db.query(TrackedKeyword)
        .filter(TrackedKeyword.app_id == app_id, TrackedKeyword.is_active == True)
        .all()
    )
    updated = 0
    for tk in tracked:
        rank = await refresh_tracked_keyword_rank(db, tk)
        if rank is not None:
            updated += 1
    return {"updated": updated, "total": len(tracked)}


def seed_rank_history(
    db: Session,
    tk: TrackedKeyword,
    current_rank: int,
    keyword_term: str,
    days: int = 30,
) -> None:
    """Backfill demo rank history so charts work immediately after seeding."""
    rng = random.Random(tk.id * 1000 + len(keyword_term))
    rank = current_rank + rng.randint(3, 12)
    now = datetime.datetime.utcnow()

    for day_offset in range(days, 0, -1):
        drift = rng.randint(-2, 2)
        rank = max(1, min(200, rank + drift))
        recorded_at = now - datetime.timedelta(days=day_offset)
        record = record_rank(
            db,
            tk.id,
            tk.app_id,
            tk.keyword_id,
            rank,
            tk.country,
        )
        record.recorded_at = recorded_at
        db.commit()

    record_rank(db, tk.id, tk.app_id, tk.keyword_id, current_rank, tk.country)
