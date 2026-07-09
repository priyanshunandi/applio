from sqlalchemy.orm import Session
from app.models.app import App, Competitor, TrackedKeyword, RankRecord
from app.services.app_store import search_apps, lookup_app
import datetime


async def find_competitors(app_name: str, country: str = "US") -> list[dict]:
    results = []
    for kw in ["apps like " + app_name, app_name + " alternative"]:
        apps = await search_apps(kw, country)
        for i, a in enumerate(apps[:10]):
            results.append({
                "rank": i + 1,
                "app_id": str(a.get("trackId", "")),
                "name": a.get("trackName", ""),
                "developer": a.get("artistName", ""),
                "icon_url": a.get("artworkUrl100", ""),
                "rating": a.get("averageUserRating", 0),
                "rating_count": a.get("userRatingCount", 0),
            })
    return results


async def add_competitor(
    db: Session, owner_app_id: int, competitor_store_id: str, country: str = "US"
) -> Competitor:
    info = await lookup_app(competitor_store_id, country)
    if not info:
        raise ValueError("App not found")

    competitor = db.query(App).filter(App.app_id == competitor_store_id).first()
    if not competitor:
        competitor = App(
            app_id=competitor_store_id,
            name=info.get("trackName", "Unknown"),
            developer=info.get("artistName", ""),
            icon_url=info.get("artworkUrl100", ""),
            category=info.get("primaryGenreName", ""),
            rating=info.get("averageUserRating", 0),
            rating_count=info.get("userRatingCount", 0),
            price=info.get("formattedPrice", "free"),
            description=info.get("description", ""),
            app_store_url=info.get("trackViewUrl", ""),
        )
        db.add(competitor)
        db.commit()
        db.refresh(competitor)

    existing = (
        db.query(Competitor)
        .filter(
            Competitor.owner_app_id == owner_app_id,
            Competitor.competitor_app_id == competitor.id,
            Competitor.country == country,
        )
        .first()
    )
    if existing:
        return existing

    comp = Competitor(
        owner_app_id=owner_app_id,
        competitor_app_id=competitor.id,
        country=country,
    )
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return comp


def get_competitor_comparison(db: Session, owner_app_id: int) -> list[dict]:
    competitors = (
        db.query(Competitor)
        .filter(Competitor.owner_app_id == owner_app_id, Competitor.is_active == True)
        .all()
    )
    result = []
    for c in competitors:
        comp_app = db.query(App).filter(App.id == c.competitor_app_id).first()
        if not comp_app:
            continue

        owner_kw_count = (
            db.query(TrackedKeyword)
            .filter(TrackedKeyword.app_id == owner_app_id, TrackedKeyword.is_active == True)
            .count()
        )
        comp_kw_count = (
            db.query(TrackedKeyword)
            .filter(TrackedKeyword.app_id == c.competitor_app_id, TrackedKeyword.is_active == True)
            .count()
        )

        result.append({
            "id": c.id,
            "app": {
                "id": comp_app.id,
                "name": comp_app.name,
                "icon_url": comp_app.icon_url,
                "rating": comp_app.rating,
                "rating_count": comp_app.rating_count,
                "category": comp_app.category,
            },
            "country": c.country,
            "tracked_keywords": comp_kw_count,
            "owner_tracked_keywords": owner_kw_count,
            "added_at": c.created_at.isoformat(),
        })
    return result
