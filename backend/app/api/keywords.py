from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.app import Keyword, App, TrackedKeyword
from app.services.keyword_service import track_keyword, get_rank_history, research_keyword
from app.services.keyword_workspace import (
    get_workspace,
    refresh_workspace,
    enrich_tracked_keyword,
    get_keyword_preview,
)
from pydantic import BaseModel

router = APIRouter(prefix="/api/keywords", tags=["keywords"])


class TrackRequest(BaseModel):
    app_id: int
    term: str
    country: str = "US"


class NotesRequest(BaseModel):
    notes: str = ""


@router.get("/research")
async def keyword_research(q: str, country: str = "US"):
    if not q.strip():
        raise HTTPException(400, "Query is required")
    try:
        result = await research_keyword(q.strip(), country)
        return result
    except Exception as exc:
        raise HTTPException(502, f"App Store search failed: {exc}")


@router.get("/preview")
async def keyword_preview(
    q: str,
    country: str = "US",
    app_id: int | None = Query(None),
):
    """Astro-style single keyword preview with popularity, difficulty, position, rankings."""
    if not q.strip():
        raise HTTPException(400, "Query is required")
    app_store_id = None
    if app_id:
        from app.core.database import SessionLocal
        db = SessionLocal()
        try:
            app = db.query(App).filter(App.id == app_id).first()
            if app:
                app_store_id = app.app_id
        finally:
            db.close()
    try:
        return await get_keyword_preview(q.strip(), app_store_id, country)
    except Exception as exc:
        raise HTTPException(502, f"App Store search failed: {exc}")


@router.get("/workspace/{app_id}")
async def keyword_workspace(
    app_id: int,
    refresh: bool = Query(False),
    country: str | None = Query(None),
    db: Session = Depends(get_db),
):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    try:
        return await get_workspace(db, app_id, refresh=refresh, country=country)
    except Exception as exc:
        raise HTTPException(502, f"Workspace load failed: {exc}")


@router.post("/workspace/{app_id}/refresh")
async def refresh_keyword_workspace(app_id: int, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    try:
        return await refresh_workspace(db, app_id)
    except Exception as exc:
        raise HTTPException(502, f"Refresh failed: {exc}")


@router.patch("/track/{tracked_keyword_id}/notes")
def update_notes(tracked_keyword_id: int, body: NotesRequest, db: Session = Depends(get_db)):
    tk = db.query(TrackedKeyword).filter(TrackedKeyword.id == tracked_keyword_id).first()
    if not tk:
        raise HTTPException(404, "Tracked keyword not found")
    tk.notes = body.notes
    db.commit()
    return {"ok": True, "notes": tk.notes}


@router.post("/track")
async def track(body: TrackRequest, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == body.app_id).first()
    if not app:
        raise HTTPException(404, "App not found")

    term = body.term.strip()
    if not term:
        raise HTTPException(400, "Keyword term is required")

    keyword = db.query(Keyword).filter(Keyword.term == term).first()
    if not keyword:
        keyword = Keyword(term=term)
        db.add(keyword)
        db.commit()
        db.refresh(keyword)

    tracked = track_keyword(db, body.app_id, keyword.id, body.country)
    row = await enrich_tracked_keyword(db, tracked)
    if not row:
        raise HTTPException(500, "Failed to enrich keyword data")

    return row


@router.post("/refresh/{app_id}")
async def refresh_ranks(app_id: int, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    try:
        return await refresh_workspace(db, app_id)
    except Exception as exc:
        raise HTTPException(502, f"Rank refresh failed: {exc}")


@router.get("/tracked/{app_id}")
async def list_tracked(app_id: int, db: Session = Depends(get_db)):
    data = await get_workspace(db, app_id, refresh=False)
    return data.get("keywords", [])


@router.get("/history/{tracked_keyword_id}")
def rank_history(tracked_keyword_id: int, days: int = 30, db: Session = Depends(get_db)):
    history = get_rank_history(db, tracked_keyword_id, days)
    return {"history": history}


@router.delete("/track/{tracked_keyword_id}")
def untrack(tracked_keyword_id: int, db: Session = Depends(get_db)):
    tk = db.query(TrackedKeyword).filter(TrackedKeyword.id == tracked_keyword_id).first()
    if not tk:
        raise HTTPException(404, "Tracked keyword not found")
    tk.is_active = False
    db.commit()
    return {"ok": True}
