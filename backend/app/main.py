from contextlib import asynccontextmanager
import logging

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.api import apps, keywords, reviews, competitors, dashboard, discovery
from app.services.rank_service import refresh_app_ranks
from app.seed import run_seed

logger = logging.getLogger(__name__)

Base.metadata.create_all(bind=engine)


def _migrate_tracked_keyword_columns():
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    if "tracked_keywords" not in inspector.get_table_names():
        return
    existing = {c["name"] for c in inspector.get_columns("tracked_keywords")}
    additions = {
        "notes": "TEXT",
        "last_refreshed_at": "DATETIME",
        "popularity_score": "INTEGER",
        "difficulty_score": "REAL",
        "top_rankings": "TEXT",
        "chance_to_rank": "VARCHAR(20)",
    }
    with engine.begin() as conn:
        for column, col_type in additions.items():
            if column not in existing:
                conn.execute(text(f"ALTER TABLE tracked_keywords ADD COLUMN {column} {col_type}"))


_migrate_tracked_keyword_columns()

API_VERSION = 2

scheduler = BackgroundScheduler()


def _enrich_stale_keywords():
    """Populate workspace metrics for keywords that were never refreshed."""
    import asyncio

    from app.models.app import TrackedKeyword
    from app.services.keyword_workspace import enrich_tracked_keyword

    db = SessionLocal()
    try:
        stale = (
            db.query(TrackedKeyword)
            .filter(
                TrackedKeyword.is_active == True,
                TrackedKeyword.last_refreshed_at.is_(None),
            )
            .limit(20)
            .all()
        )
        for tk in stale:
            try:
                asyncio.run(enrich_tracked_keyword(db, tk))
            except Exception as exc:
                logger.warning("Startup enrich failed for keyword %s: %s", tk.id, exc)
    finally:
        db.close()


def _refresh_all_ranks():
    import asyncio

    db = SessionLocal()
    try:
        from app.models.app import App

        apps_list = db.query(App).all()
        for app in apps_list:
            try:
                result = asyncio.run(refresh_app_ranks(db, app.id))
                logger.info("Refreshed ranks for %s: %s", app.name, result)
            except Exception as exc:
                logger.warning("Rank refresh failed for app %s: %s", app.id, exc)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        result = await run_seed(force=False)
        if result.get("seeded"):
            logger.info("Seeded demo data: %s", result)
    except Exception as exc:
        logger.warning("Seed skipped: %s", exc)

    scheduler.add_job(_refresh_all_ranks, "interval", hours=24, id="daily_rank_refresh")
    scheduler.start()

    try:
        _enrich_stale_keywords()
    except Exception as exc:
        logger.warning("Stale keyword enrich skipped: %s", exc)

    yield
    scheduler.shutdown(wait=False)


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(apps.router)
app.include_router(keywords.router)
app.include_router(reviews.router)
app.include_router(competitors.router)
app.include_router(dashboard.router)
app.include_router(discovery.router)


@app.get("/api/health")
def health():
    from app.models.app import App, TrackedKeyword, Review

    db = SessionLocal()
    try:
        return {
            "status": "ok",
            "app": settings.app_name,
            "api_version": API_VERSION,
            "features": {
                "workspace": True,
                "discovery": True,
                "keyword_preview": True,
            },
            "apps": db.query(App).count(),
            "tracked_keywords": db.query(TrackedKeyword).filter(TrackedKeyword.is_active == True).count(),
            "reviews": db.query(Review).count(),
        }
    finally:
        db.close()
