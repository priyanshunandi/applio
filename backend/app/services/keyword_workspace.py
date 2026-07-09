"""Astro-style keyword workspace: popularity, difficulty, position, top rankings."""

import datetime
import json

from sqlalchemy.orm import Session

from app.models.app import App, Keyword, TrackedKeyword
from app.services.app_store import search_apps
from app.services.discovery_service import calculate_keyword_metrics, get_difficulty_label
from app.services.keyword_service import record_rank


def _format_top_rankings(results: list[dict], limit: int = 5) -> list[dict]:
    rankings = []
    for i, r in enumerate(results[:limit]):
        rankings.append({
            "rank": i + 1,
            "app_id": str(r.get("trackId", "")),
            "name": r.get("trackName", ""),
            "icon_url": r.get("artworkUrl100", ""),
            "developer": r.get("artistName", ""),
        })
    return rankings


def _find_position(results: list[dict], app_store_id: str) -> int | None:
    for i, r in enumerate(results):
        if str(r.get("trackId", "")) == str(app_store_id):
            return i + 1
    return None


def _serialize_row(tk: TrackedKeyword, kw: Keyword, app: App) -> dict:
    top_rankings = []
    if tk.top_rankings:
        try:
            top_rankings = json.loads(tk.top_rankings)
        except json.JSONDecodeError:
            top_rankings = []

    return {
        "id": tk.id,
        "keyword_id": kw.id,
        "term": kw.term,
        "country": tk.country,
        "notes": tk.notes or "",
        "last_refreshed_at": tk.last_refreshed_at.isoformat() if tk.last_refreshed_at else None,
        "popularity": tk.popularity_score or 0,
        "difficulty": tk.difficulty_score or 0,
        "difficulty_label": get_difficulty_label(int(tk.difficulty_score or 0)),
        "position": tk.current_rank,
        "best_rank": tk.best_rank,
        "worst_rank": tk.worst_rank,
        "chance_to_rank": tk.chance_to_rank or "unknown",
        "rankings": top_rankings,
        "app_name": app.name,
        "app_icon_url": app.icon_url,
    }


async def enrich_tracked_keyword(db: Session, tk: TrackedKeyword) -> dict | None:
    app = db.query(App).filter(App.id == tk.app_id).first()
    keyword = db.query(Keyword).filter(Keyword.id == tk.keyword_id).first()
    if not app or not keyword:
        return None

    results = await search_apps(keyword.term, tk.country, limit=25)
    metrics = calculate_keyword_metrics(results)
    position = _find_position(results, app.app_id)
    top_rankings = _format_top_rankings(results)

    tk.popularity_score = metrics["popularity_score"]
    tk.difficulty_score = metrics["difficulty"]
    tk.chance_to_rank = metrics["chance_to_rank"]
    tk.top_rankings = json.dumps(top_rankings)
    tk.last_refreshed_at = datetime.datetime.utcnow()

    if position is not None:
        if tk.initial_rank is None:
            tk.initial_rank = position
        tk.current_rank = position
        record_rank(db, tk.id, tk.app_id, tk.keyword_id, position, tk.country)

    keyword.popularity = metrics["popularity_score"]
    keyword.difficulty = metrics["difficulty"]
    keyword.last_fetched = tk.last_refreshed_at
    db.commit()
    db.refresh(tk)

    return _serialize_row(tk, keyword, app)


async def get_keyword_preview(term: str, app_store_id: str | None, country: str = "US") -> dict:
    """Single-keyword Astro-style preview (research before adding)."""
    results = await search_apps(term, country, limit=25)
    metrics = calculate_keyword_metrics(results)
    position = _find_position(results, app_store_id) if app_store_id else None

    return {
        "term": term,
        "country": country,
        "notes": "",
        "last_refreshed_at": datetime.datetime.utcnow().isoformat(),
        "popularity": metrics["popularity_score"],
        "difficulty": metrics["difficulty"],
        "difficulty_label": metrics["difficulty_label"],
        "position": position,
        "chance_to_rank": metrics["chance_to_rank"],
        "competition_strength": metrics["competition_strength"],
        "rankings": _format_top_rankings(results),
        "total_results": len(results),
    }


async def get_workspace(
    db: Session,
    app_id: int,
    refresh: bool = False,
    country: str | None = None,
) -> dict:
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        return {"app": None, "keywords": []}

    query = (
        db.query(TrackedKeyword, Keyword)
        .join(Keyword, TrackedKeyword.keyword_id == Keyword.id)
        .filter(TrackedKeyword.app_id == app_id, TrackedKeyword.is_active == True)
    )
    if country:
        query = query.filter(TrackedKeyword.country == country.upper())
    tracked = query.order_by(TrackedKeyword.created_at.desc()).all()

    rows = []
    for tk, kw in tracked:
        if refresh:
            row = await enrich_tracked_keyword(db, tk)
            if row:
                rows.append(row)
        else:
            rows.append(_serialize_row(tk, kw, app))

    return {
        "app": {
            "id": app.id,
            "name": app.name,
            "icon_url": app.icon_url,
            "developer": app.developer,
            "category": app.category,
        },
        "keywords": rows,
        "total": len(rows),
    }


async def refresh_workspace(db: Session, app_id: int) -> dict:
    return await get_workspace(db, app_id, refresh=True)
