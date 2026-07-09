from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.app import App
from app.services.app_store import search_apps, lookup_app
from app.services.keyword_service import research_keyword
from pydantic import BaseModel

router = APIRouter(prefix="/api/apps", tags=["apps"])


class AppCreate(BaseModel):
    app_store_id: str
    country: str = "US"


@router.get("/search")
async def search(q: str, country: str = "US"):
    if not q.strip():
        raise HTTPException(400, "Query is required")
    try:
        results = await search_apps(q.strip(), country)
    except Exception as exc:
        raise HTTPException(502, f"App Store search failed: {exc}")
    return [
        {
            "app_id": str(r.get("trackId", "")),
            "name": r.get("trackName", ""),
            "developer": r.get("artistName", ""),
            "icon_url": r.get("artworkUrl100", ""),
            "rating": r.get("averageUserRating", 0),
            "rating_count": r.get("userRatingCount", 0),
            "category": r.get("primaryGenreName", ""),
            "price": r.get("formattedPrice", "free"),
        }
        for r in results
    ]


@router.post("/register")
async def register_app(body: AppCreate, db: Session = Depends(get_db)):
    try:
        info = await lookup_app(body.app_store_id, body.country)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"App Store lookup failed: {exc}")
    if not info:
        raise HTTPException(status_code=404, detail="App not found on App Store")

    existing = db.query(App).filter(App.app_id == body.app_store_id).first()
    if existing:
        return {
            "id": existing.id,
            "app_id": existing.app_id,
            "name": existing.name,
            "developer": existing.developer,
            "icon_url": existing.icon_url,
            "category": existing.category,
            "rating": existing.rating,
            "rating_count": existing.rating_count,
            "price": existing.price,
            "app_store_url": existing.app_store_url,
        }

    app = App(
        app_id=body.app_store_id,
        name=info.get("trackName", "Unknown"),
        developer=info.get("artistName", ""),
        icon_url=info.get("artworkUrl100", ""),
        category=info.get("primaryGenreName", ""),
        rating=info.get("averageUserRating", 0) or 0,
        rating_count=info.get("userRatingCount", 0) or 0,
        price=info.get("formattedPrice", "free"),
        description=info.get("description", ""),
        app_store_url=info.get("trackViewUrl", ""),
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    return {
        "id": app.id,
        "app_id": app.app_id,
        "name": app.name,
        "developer": app.developer,
        "icon_url": app.icon_url,
        "category": app.category,
        "rating": app.rating,
        "rating_count": app.rating_count,
        "price": app.price,
        "app_store_url": app.app_store_url,
    }


@router.get("/")
def list_apps(db: Session = Depends(get_db)):
    apps = db.query(App).all()
    return [
        {
            "id": a.id,
            "app_id": a.app_id,
            "name": a.name,
            "developer": a.developer,
            "icon_url": a.icon_url,
            "category": a.category,
            "rating": a.rating,
            "rating_count": a.rating_count,
            "price": a.price,
            "app_store_url": a.app_store_url,
        }
        for a in apps
    ]


@router.get("/{app_id}")
def get_app(app_id: int, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    return app
