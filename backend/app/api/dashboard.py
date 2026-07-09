from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.app import App, TrackedKeyword, Review, Competitor, RankRecord

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    apps = db.query(App).all()
    tracked = db.query(TrackedKeyword).filter(TrackedKeyword.is_active == True).count()
    reviews = db.query(Review).count()
    competitors = db.query(Competitor).filter(Competitor.is_active == True).count()
    rank_records = db.query(RankRecord).count()

    owner = apps[0] if apps else None
    recent_ranks = []
    if owner:
        tks = (
            db.query(TrackedKeyword)
            .filter(TrackedKeyword.app_id == owner.id, TrackedKeyword.is_active == True)
            .limit(5)
            .all()
        )
        from app.models.app import Keyword

        for tk in tks:
            kw = db.query(Keyword).filter(Keyword.id == tk.keyword_id).first()
            recent_ranks.append({
                "term": kw.term if kw else "",
                "current_rank": tk.current_rank,
                "best_rank": tk.best_rank,
                "country": tk.country,
            })

    return {
        "total_apps": len(apps),
        "tracked_keywords": tracked,
        "total_reviews": reviews,
        "competitors": competitors,
        "rank_records": rank_records,
        "owner_app": {
            "id": owner.id,
            "name": owner.name,
            "icon_url": owner.icon_url,
            "rating": owner.rating,
        } if owner else None,
        "recent_ranks": recent_ranks,
    }
