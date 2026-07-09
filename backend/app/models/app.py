import datetime
from sqlalchemy import Column, Integer, String, DateTime, Float, Text, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base


class App(Base):
    __tablename__ = "apps"

    id = Column(Integer, primary_key=True, index=True)
    app_id = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    bundle_id = Column(String, nullable=True)
    developer = Column(String, nullable=True)
    icon_url = Column(String, nullable=True)
    category = Column(String, nullable=True)
    rating = Column(Float, default=0.0)
    rating_count = Column(Integer, default=0)
    price = Column(String, default="free")
    description = Column(Text, nullable=True)
    app_store_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    tracked_keywords = relationship("TrackedKeyword", back_populates="app")
    rank_records = relationship("RankRecord", back_populates="app")
    reviews = relationship("Review", back_populates="app")


class Keyword(Base):
    __tablename__ = "keywords"

    id = Column(Integer, primary_key=True, index=True)
    term = Column(String, index=True, nullable=False)
    popularity = Column(Integer, default=0)
    difficulty = Column(Float, default=0.0)
    relevance = Column(Float, default=0.0)
    last_fetched = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    tracked_keywords = relationship("TrackedKeyword", back_populates="keyword")
    rank_records = relationship("RankRecord", back_populates="keyword")


class TrackedKeyword(Base):
    __tablename__ = "tracked_keywords"

    id = Column(Integer, primary_key=True, index=True)
    app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    keyword_id = Column(Integer, ForeignKey("keywords.id"), nullable=False)
    country = Column(String, default="US")
    initial_rank = Column(Integer, nullable=True)
    current_rank = Column(Integer, nullable=True)
    best_rank = Column(Integer, nullable=True)
    worst_rank = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    last_refreshed_at = Column(DateTime, nullable=True)
    popularity_score = Column(Integer, nullable=True)
    difficulty_score = Column(Float, nullable=True)
    top_rankings = Column(Text, nullable=True)
    chance_to_rank = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    app = relationship("App", back_populates="tracked_keywords")
    keyword = relationship("Keyword", back_populates="tracked_keywords")
    rank_records = relationship("RankRecord", back_populates="tracked_keyword")


class RankRecord(Base):
    __tablename__ = "rank_records"

    id = Column(Integer, primary_key=True, index=True)
    tracked_keyword_id = Column(Integer, ForeignKey("tracked_keywords.id"), nullable=False)
    app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    keyword_id = Column(Integer, ForeignKey("keywords.id"), nullable=False)
    rank = Column(Integer, nullable=False)
    country = Column(String, default="US")
    recorded_at = Column(DateTime, default=datetime.datetime.utcnow)

    tracked_keyword = relationship("TrackedKeyword", back_populates="rank_records")
    app = relationship("App", back_populates="rank_records")
    keyword = relationship("Keyword", back_populates="rank_records")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    review_id = Column(String, unique=True, nullable=True)
    title = Column(String, nullable=True)
    body = Column(Text, nullable=True)
    rating = Column(Integer, nullable=True)
    author = Column(String, nullable=True)
    version = Column(String, nullable=True)
    country = Column(String, default="US")
    sentiment = Column(String, nullable=True)
    sentiment_score = Column(Float, nullable=True)
    topics = Column(Text, nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    app = relationship("App", back_populates="reviews")


class Competitor(Base):
    __tablename__ = "competitors"

    id = Column(Integer, primary_key=True, index=True)
    owner_app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    competitor_app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    country = Column(String, default="US")
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
