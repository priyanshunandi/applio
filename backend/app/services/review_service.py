from sqlalchemy.orm import Session
from app.models.app import Review
from app.services.app_store import fetch_reviews
from textblob import TextBlob
import datetime
import json
import re


def analyze_sentiment(text: str) -> tuple[str, float]:
    if not text:
        return "neutral", 0.0
    blob = TextBlob(text)
    polarity = blob.sentiment.polarity
    if polarity > 0.1:
        return "positive", round(polarity, 3)
    elif polarity < -0.1:
        return "negative", round(polarity, 3)
    return "neutral", round(polarity, 3)


def extract_topics(text: str) -> list[str]:
    topics = []
    text_lower = text.lower()
    topic_map = {
        "bug": ["bug", "crash", "glitch", "error", "freeze", "broken"],
        "feature_request": ["wish", "would be great", "please add", "missing", "need"],
        "ui": ["ui", "design", "interface", "layout", "button", "navigation"],
        "performance": ["slow", "lag", "loading", "memory", "battery", "fast"],
        "ads": ["ad", "ads", "advertisement", "popup"],
        "price": ["price", "expensive", "cost", "subscription", "premium", "free"],
        "support": ["support", "help", "response", "customer service"],
        "update": ["update", "version", "new", "recently"],
    }
    for topic, keywords in topic_map.items():
        if any(kw in text_lower for kw in keywords):
            topics.append(topic)
    return topics


async def fetch_and_store_reviews(
    db: Session, app_id: int, app_store_id: str, country: str = "US"
) -> list[Review]:
    entries = await fetch_reviews(app_store_id, country)
    saved = []
    for entry in entries:
        if "id" not in entry or isinstance(entry.get("id"), dict):
            review_id = str(entry.get("id", {}).get("label", ""))
        else:
            review_id = str(entry.get("id", ""))

        title = entry.get("title", {}).get("label", "") if isinstance(entry.get("title"), dict) else entry.get("title", "")
        body = entry.get("content", {}).get("label", "") if isinstance(entry.get("content"), dict) else entry.get("content", "")
        author = entry.get("author", {}).get("name", {}).get("label", "") if isinstance(entry.get("author"), dict) else ""
        rating_label = entry.get("im:rating", {}).get("label", "0") if isinstance(entry.get("im:rating"), dict) else "0"
        version_label = entry.get("im:version", {}).get("label", "") if isinstance(entry.get("im:version"), dict) else ""

        existing = db.query(Review).filter(Review.review_id == review_id).first()
        if existing:
            continue

        sentiment, score = analyze_sentiment(f"{title} {body}")
        topics = extract_topics(f"{title} {body}")

        review = Review(
            app_id=app_id,
            review_id=review_id,
            title=title,
            body=body,
            rating=int(rating_label) if rating_label.isdigit() else 0,
            author=author,
            version=version_label,
            country=country,
            sentiment=sentiment,
            sentiment_score=score,
            topics=json.dumps(topics) if topics else None,
            reviewed_at=datetime.datetime.utcnow(),
        )
        db.add(review)
        saved.append(review)

    db.commit()
    return saved


def get_review_summary(db: Session, app_id: int, days: int = 30) -> dict:
    cutoff = datetime.datetime.utcnow() - datetime.timedelta(days=days)
    reviews = (
        db.query(Review)
        .filter(Review.app_id == app_id, Review.created_at >= cutoff)
        .all()
    )

    total = len(reviews)
    if total == 0:
        return {"total": 0, "avg_rating": 0, "sentiment_breakdown": {}, "top_topics": [], "reviews_over_time": []}

    avg_rating = sum(r.rating for r in reviews) / total
    sentiment_counts = {"positive": 0, "negative": 0, "neutral": 0}
    topic_counts = {}
    for r in reviews:
        if r.sentiment in sentiment_counts:
            sentiment_counts[r.sentiment] += 1
        if r.topics:
            for t in json.loads(r.topics):
                topic_counts[t] = topic_counts.get(t, 0) + 1

    time_series = {}
    for r in reviews:
        day = r.created_at.strftime("%Y-%m-%d")
        if day not in time_series:
            time_series[day] = {"positive": 0, "negative": 0, "neutral": 0, "total": 0}
        sent = r.sentiment or "neutral"
        time_series[day][sent] = time_series[day].get(sent, 0) + 1
        time_series[day]["total"] += 1

    return {
        "total": total,
        "avg_rating": round(avg_rating, 2),
        "sentiment_breakdown": sentiment_counts,
        "top_topics": sorted(topic_counts.items(), key=lambda x: -x[1])[:10],
        "reviews_over_time": [
            {"date": d, **v} for d, v in sorted(time_series.items())
        ],
    }
