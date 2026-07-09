"""Seed the database with demo ASO data using real App Store apps."""

import asyncio
import datetime
import json

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.app import App, Competitor, Keyword, Review, TrackedKeyword
from app.services.app_store import lookup_app
from app.services.competitor_service import add_competitor
from app.services.keyword_service import track_keyword
from app.services.keyword_workspace import enrich_tracked_keyword
from app.services.rank_service import find_app_rank, refresh_tracked_keyword_rank, seed_rank_history
from app.services.review_service import analyze_sentiment, extract_topics, fetch_and_store_reviews

DEMO_APPS = [
    {"store_id": "493145008", "role": "owner", "keywords": ["meditation", "mindfulness", "sleep"]},
    {"store_id": "571800810", "role": "competitor"},
    {"store_id": "337472899", "role": "competitor"},
]

DEMO_REVIEWS = [
    {
        "title": "Life changing",
        "body": "This meditation app helped me sleep better and feel less anxious every day.",
        "rating": 5,
        "author": "Sarah M.",
        "days_ago": 2,
    },
    {
        "title": "Great content",
        "body": "Love the guided sessions. The UI is clean and easy to navigate.",
        "rating": 5,
        "author": "James K.",
        "days_ago": 5,
    },
    {
        "title": "Good but pricey",
        "body": "Excellent features but the subscription price is a bit expensive for what you get.",
        "rating": 3,
        "author": "Alex T.",
        "days_ago": 8,
    },
    {
        "title": "Crash on update",
        "body": "After the latest update the app crashes on launch. Please fix this bug quickly.",
        "rating": 1,
        "author": "Mike R.",
        "days_ago": 12,
    },
    {
        "title": "Missing offline mode",
        "body": "Would be great if you could download sessions for offline use. Please add this feature.",
        "rating": 4,
        "author": "Emma L.",
        "days_ago": 15,
    },
    {
        "title": "Too many ads",
        "body": "The free version shows too many ads. Makes it hard to focus during meditation.",
        "rating": 2,
        "author": "Chris P.",
        "days_ago": 20,
    },
    {
        "title": "Perfect for beginners",
        "body": "Simple and effective. Great support from the team when I had questions.",
        "rating": 5,
        "author": "Nina W.",
        "days_ago": 25,
    },
    {
        "title": "Slow loading",
        "body": "App is slow to load sessions and uses a lot of battery on my phone.",
        "rating": 2,
        "author": "David H.",
        "days_ago": 30,
    },
]


async def register_app(db: Session, store_id: str, country: str = "US") -> App | None:
    existing = db.query(App).filter(App.app_id == store_id).first()
    if existing:
        return existing

    info = await lookup_app(store_id, country)
    if not info:
        return None

    app = App(
        app_id=store_id,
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
    return app


def seed_demo_reviews(db: Session, app_id: int) -> None:
    if db.query(Review).filter(Review.app_id == app_id).count() > 0:
        return

    now = datetime.datetime.utcnow()
    for i, item in enumerate(DEMO_REVIEWS):
        text = f"{item['title']} {item['body']}"
        sentiment, score = analyze_sentiment(text)
        topics = extract_topics(text)
        reviewed_at = now - datetime.timedelta(days=item["days_ago"])

        review = Review(
            app_id=app_id,
            review_id=f"demo-{app_id}-{i}",
            title=item["title"],
            body=item["body"],
            rating=item["rating"],
            author=item["author"],
            version="1.0.0",
            country="US",
            sentiment=sentiment,
            sentiment_score=score,
            topics=json.dumps(topics) if topics else None,
            reviewed_at=reviewed_at,
            created_at=reviewed_at,
        )
        db.add(review)
    db.commit()


async def run_seed(force: bool = False) -> dict:
    db = SessionLocal()
    try:
        if not force and db.query(App).count() > 0:
            return {"seeded": False, "reason": "Database already has data"}

        owner_cfg = next(a for a in DEMO_APPS if a["role"] == "owner")
        owner = await register_app(db, owner_cfg["store_id"])
        if not owner:
            return {"seeded": False, "reason": "Could not register owner app from App Store"}

        for cfg in DEMO_APPS:
            if cfg["role"] != "competitor":
                continue
            await register_app(db, cfg["store_id"])
            await add_competitor(db, owner.id, cfg["store_id"], "US")

        tracked_count = 0
        for term in owner_cfg["keywords"]:
            keyword = db.query(Keyword).filter(Keyword.term == term).first()
            if not keyword:
                keyword = Keyword(term=term, popularity=50, difficulty=45.0)
                db.add(keyword)
                db.commit()
                db.refresh(keyword)

            tk = track_keyword(db, owner.id, keyword.id, "US")
            rank = await find_app_rank(owner.app_id, term, "US")
            if rank:
                tk.initial_rank = rank
                seed_rank_history(db, tk, rank, term, days=30)
            else:
                seed_rank_history(db, tk, 25, term, days=30)
            try:
                await enrich_tracked_keyword(db, tk)
            except Exception:
                pass
            tracked_count += 1

        seed_demo_reviews(db, owner.id)

        try:
            await fetch_and_store_reviews(db, owner.id, owner.app_id, "US")
        except Exception:
            pass

        return {
            "seeded": True,
            "owner_app": owner.name,
            "tracked_keywords": tracked_count,
            "competitors": len(DEMO_APPS) - 1,
        }
    finally:
        db.close()


def seed_if_empty() -> dict:
    return asyncio.run(run_seed(force=False))


if __name__ == "__main__":
    result = asyncio.run(run_seed(force=True))
    print(result)
