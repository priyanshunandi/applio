from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.app import App, Review
from app.services.review_service import fetch_and_store_reviews, get_review_summary
from pydantic import BaseModel

router = APIRouter(prefix="/api/reviews", tags=["reviews"])


class FetchRequest(BaseModel):
    app_id: int
    country: str = "US"


@router.post("/fetch")
async def fetch_reviews(body: FetchRequest, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == body.app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    reviews = await fetch_and_store_reviews(db, body.app_id, app.app_id, body.country)
    return {"fetched": len(reviews)}


@router.get("/summary/{app_id}")
def review_summary(app_id: int, days: int = 30, db: Session = Depends(get_db)):
    app = db.query(App).filter(App.id == app_id).first()
    if not app:
        raise HTTPException(404, "App not found")
    return get_review_summary(db, app_id, days)


@router.get("/{app_id}")
def list_reviews(
    app_id: int,
    sentiment: str = None,
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
):
    query = db.query(Review).filter(Review.app_id == app_id)
    if sentiment:
        query = query.filter(Review.sentiment == sentiment)
    total = query.count()
    reviews = query.order_by(Review.created_at.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "reviews": [
            {
                "id": r.id,
                "title": r.title,
                "body": r.body[:200] if r.body else None,
                "rating": r.rating,
                "author": r.author,
                "version": r.version,
                "country": r.country,
                "sentiment": r.sentiment,
                "sentiment_score": r.sentiment_score,
                "topics": r.topics,
                "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
            }
            for r in reviews
        ],
    }
