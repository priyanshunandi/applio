from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.app import App, Competitor, TrackedKeyword
from app.services.competitor_service import find_competitors, add_competitor, get_competitor_comparison
from app.services.keyword_service import track_keyword
from app.services.app_store import search_apps
from pydantic import BaseModel

router = APIRouter(prefix="/api/competitors", tags=["competitors"])


class AddCompetitorRequest(BaseModel):
    app_id: int
    competitor_store_id: str
    country: str = "US"


class TrackCompetitorKeywordsRequest(BaseModel):
    owner_app_id: int
    competitor_id: int
    country: str = "US"


@router.get("/find/{app_id}")
async def find(app_id: int, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    competitors = await find_competitors(app.name)
    return competitors


@router.post("/add")
async def add(body: AddCompetitorRequest, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == body.app_id).first()
    if not app:
        raise HTTPException(404, "Your app not found. Register it first.")
    comp = await add_competitor(db, body.app_id, body.competitor_store_id, body.country)
    return comp


@router.get("/compare/{app_id}")
def compare(app_id: int, db: Session = Depends(get_db)):
    return get_competitor_comparison(db, app_id)


@router.get("/")
def list_competitors(db: Session = Depends(get_db)):
    return db.query(Competitor).all()


@router.post("/track-keywords")
async def track_competitor_keywords(body: TrackCompetitorKeywordsRequest, db: Session = Depends(get_db)):
    comp = db.query(Competitor).filter(Competitor.id == body.competitor_id).first()
    if not comp:
        raise HTTPException(404, "Competitor not found")
    comp_app = db.query(App).filter(App.id == comp.competitor_app_id).first()
    if not comp_app:
        raise HTTPException(404, "Competitor app not found")

    results = await search_apps(comp_app.name, body.country)
    tracked = []
    for r in results[:20]:
        term = r.get("trackName", "")
        if not term:
            continue
        from app.models.app import Keyword
        keyword = db.query(Keyword).filter(Keyword.term == term).first()
        if not keyword:
            keyword = Keyword(term=term)
            db.add(keyword)
            db.commit()
            db.refresh(keyword)

        existing = (
            db.query(TrackedKeyword)
            .filter(
                TrackedKeyword.app_id == comp_app.id,
                TrackedKeyword.keyword_id == keyword.id,
                TrackedKeyword.country == body.country,
            )
            .first()
        )
        if not existing:
            tk = track_keyword(db, comp_app.id, keyword.id, body.country)
            tracked.append(tk)

    return {"tracked": len(tracked), "keywords": [t.id for t in tracked]}
