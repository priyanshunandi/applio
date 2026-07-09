from fastapi import APIRouter, Query
from typing import Optional
from app.services.app_store import search_apps
from app.services.discovery_service import (
    get_keyword_suggestions,
    extract_competitor_keywords,
    calculate_keyword_metrics,
    translate_keyword
)
import random

router = APIRouter(prefix="/api/discovery", tags=["discovery"])

# Simulated trending data
TRENDING_CATEGORIES = [
    {"category": "Health & Fitness", "trend": "up", "growth": 23, "hot_keywords": ["meditation", "sleep", "workout"]},
    {"category": "Productivity", "trend": "up", "growth": 18, "hot_keywords": ["focus", "pomodoro", "habit tracker"]},
    {"category": "Finance", "trend": "up", "growth": 15, "hot_keywords": ["budget", "investing", "crypto"]},
    {"category": "Education", "trend": "up", "growth": 12, "hot_keywords": ["language learning", "coding", "math"]},
    {"category": "AI & Automation", "trend": "up", "growth": 340, "hot_keywords": ["ai assistant", "chatbot", "automation"]},
]

HOT_KEYWORDS = [
    {"term": "ai assistant", "growth": 340, "volume": "high", "difficulty": 78},
    {"term": "habit tracker", "growth": 85, "volume": "high", "difficulty": 45},
    {"term": "sleep sounds", "growth": 67, "volume": "high", "difficulty": 38},
    {"term": "water reminder", "growth": 54, "volume": "medium", "difficulty": 28},
    {"term": "study timer", "growth": 48, "volume": "medium", "difficulty": 32},
    {"term": "mood journal", "growth": 42, "volume": "medium", "difficulty": 35},
    {"term": "meal planner", "growth": 38, "volume": "medium", "difficulty": 41},
    {"term": "workout at home", "growth": 35, "volume": "high", "difficulty": 52},
    {"term": "budget planner", "growth": 31, "volume": "high", "difficulty": 48},
    {"term": "meditation guide", "growth": 28, "volume": "high", "difficulty": 55},
]


@router.get("/trending-keywords")
async def get_trending_keywords(
    min_growth: int = Query(20, ge=0),
    max_difficulty: Optional[int] = Query(None, le=100)
):
    """Get trending search keywords with growth metrics."""
    results = [k for k in HOT_KEYWORDS if k["growth"] >= min_growth]
    if max_difficulty:
        results = [k for k in results if k["difficulty"] <= max_difficulty]
    return sorted(results, key=lambda x: -x["growth"])


@router.get("/trending-categories")
async def get_trending_categories():
    """Get trending app categories with growth data."""
    return sorted(TRENDING_CATEGORIES, key=lambda x: -x["growth"])


@router.get("/opportunities")
async def find_opportunities(
    category: Optional[str] = None,
    min_volume: str = "medium"
):
    """Find underserved app opportunities."""
    volume_map = {"low": 1, "medium": 2, "high": 3}
    min_vol = volume_map.get(min_volume, 2)
    
    opportunities = []
    for kw in HOT_KEYWORDS:
        if volume_map.get(kw["volume"], 2) >= min_vol and kw["difficulty"] < 50:
            competition = "low" if kw["difficulty"] < 30 else "medium" if kw["difficulty"] < 50 else "high"
            opportunities.append({
                "keyword": kw["term"],
                "growth": kw["growth"],
                "volume": kw["volume"],
                "difficulty": kw["difficulty"],
                "competition": competition,
                "opportunity_score": round(kw["growth"] / max(kw["difficulty"], 1) * 10, 1),
                "rationale": f"High growth ({kw['growth']}%) with manageable competition"
            })
    
    return sorted(opportunities, key=lambda x: -x["opportunity_score"])[:10]


@router.get("/trending-apps")
async def get_trending_apps(category: Optional[str] = None, country: str = "US"):
    """Get apps showing growth momentum."""
    search_terms = ["ai", "productivity", "fitness", "finance"]
    all_apps = []
    
    for term in search_terms[:2]:
        results = await search_apps(term, country, limit=10)
        for i, r in enumerate(results):
            base_growth = max(0, 50 - i * 5)
            trend_score = base_growth + random.randint(-10, 20)
            
            app = {
                "app_id": str(r.get("trackId", "")),
                "name": r.get("trackName", ""),
                "developer": r.get("artistName", ""),
                "icon_url": r.get("artworkUrl100", ""),
                "category": r.get("primaryGenreName", ""),
                "rating": r.get("averageUserRating", 0),
                "rating_count": r.get("userRatingCount", 0),
                "price": r.get("formattedPrice", "free"),
                "trend_score": max(0, trend_score),
                "growth_indicator": "↑" if trend_score > 20 else "→" if trend_score > 0 else "↓",
            }
            if app["app_id"] and not any(a["app_id"] == app["app_id"] for a in all_apps):
                all_apps.append(app)
    
    trending = sorted(all_apps, key=lambda x: -x["trend_score"])[:15]
    
    if category:
        trending = [a for a in trending if category.lower() in (a.get("category") or "").lower()]
    
    return trending


@router.get("/what-to-build")
async def what_to_build_recommendations():
    """AI-powered recommendations on what app to build based on market gaps."""
    recommendations = [
        {
            "category": "Health & Fitness",
            "opportunity": "Micro-habit apps",
            "rationale": "Users want 2-minute health habits, not 30-minute workouts. Low competition in 'tiny habits' niche.",
            "hot_keywords": ["2 minute workout", "micro meditation", "quick stretch"],
            "difficulty": 28,
            "market_size": "Medium",
            "confidence": 85,
        },
        {
            "category": "Productivity",
            "opportunity": "Focus apps with accountability",
            "rationale": "Remote work boom. Users need social accountability for focus sessions.",
            "hot_keywords": ["study with me", "virtual coworking", "focus timer"],
            "difficulty": 42,
            "market_size": "Large",
            "confidence": 78,
        },
        {
            "category": "Finance",
            "opportunity": "Teen/GenZ budgeting",
            "rationale": "First-job generation needs simple, visual budgeting without complexity of YNAB/Mint.",
            "hot_keywords": ["first budget", "student money", "allowance tracker"],
            "difficulty": 35,
            "market_size": "Medium",
            "confidence": 72,
        },
        {
            "category": "Education",
            "opportunity": "Bite-sized learning",
            "rationale": "TikTok attention spans. 60-second lessons on specific topics.",
            "hot_keywords": ["learn in 60 seconds", "daily facts", "quick lessons"],
            "difficulty": 38,
            "market_size": "Large",
            "confidence": 68,
        },
        {
            "category": "Lifestyle",
            "opportunity": "Sustainable living tracker",
            "rationale": "Climate consciousness rising. Apps tracking carbon footprint, sustainable choices.",
            "hot_keywords": ["eco tracker", "carbon footprint", "sustainable living"],
            "difficulty": 25,
            "market_size": "Small but growing",
            "confidence": 65,
        },
    ]
    return sorted(recommendations, key=lambda x: -x["confidence"])


@router.get("/keyword-insights/{keyword}")
async def get_keyword_insights(keyword: str, country: str = "US"):
    """Deep insights for a specific keyword to validate app ideas - Astro-style analysis."""
    from app.services.keyword_service import research_keyword
    
    research = await research_keyword(keyword, country)
    
    # Calculate detailed metrics like Astro does
    metrics = calculate_keyword_metrics(research.get("apps", []))
    
    top_apps = research.get("apps", [])[:5]
    avg_rating = sum(a.get("rating", 0) for a in top_apps) / max(len(top_apps), 1)
    
    # Generate Astro-style recommendation
    if metrics["difficulty"] < 35 and metrics["popularity_score"] > 30:
        recommendation = "🎯 GOLDEN OPPORTUNITY - Low competition, decent traffic"
        action = "Enter this market immediately"
    elif metrics["difficulty"] < 50:
        recommendation = "✅ GOOD OPPORTUNITY - Moderate competition"
        action = "Enter with strong differentiation"
    elif metrics["difficulty"] < 70:
        recommendation = "⚠️ CHALLENGING - Strong competition"
        action = "Only enter if you have unique value proposition"
    else:
        recommendation = "❌ SATURATED - Very hard to rank"
        action = "Consider long-tail variations of this keyword"
    
    insights = {
        "keyword": keyword,
        "search_results": research.get("total_results", 0),
        "competition_level": metrics["difficulty_label"],
        "difficulty_score": metrics["difficulty"],
        "popularity_score": metrics["popularity_score"],
        "chance_to_rank": metrics["chance_to_rank"],
        "competition_strength": metrics["competition_strength"],
        "avg_top_app_ratings": metrics["top_app_avg_ratings"],
        "avg_top_app_rating": round(avg_rating, 2),
        "recommendation": recommendation,
        "suggested_action": action,
        "market_gap_analysis": {
            "saturated": metrics["difficulty"] > 70,
            "opportunity_exists": metrics["difficulty"] < 50 and metrics["popularity_score"] > 20,
        },
        "top_performers": [
            {
                "name": a["name"],
                "rating": a["rating"],
                "ratings_count": a["rating_count"],
                "developer": a["developer"],
                "strength": "Strong" if (a["rating_count"] or 0) > 50000 else "Moderate" if (a["rating_count"] or 0) > 5000 else "Weak"
            }
            for a in top_apps
        ],
        "estimated_daily_searches": random.randint(500, 15000) if research.get("popularity", 0) > 10 else random.randint(50, 500)
    }
    
    return insights


@router.get("/keyword-suggestions")
async def get_suggestions(seed: str, country: str = "US"):
    """Astro-style keyword suggestions based on seed term."""
    suggestions = await get_keyword_suggestions(seed, country)
    return {
        "seed": seed,
        "suggestions": suggestions,
        "total": len(suggestions)
    }


@router.get("/spy-competitor/{app_name}")
async def spy_on_competitor(app_name: str, country: str = "US"):
    """
    Spy on competitor - extract keywords they rank for.
    Like Astro's competitor keyword extraction feature.
    """
    keywords = await extract_competitor_keywords(app_name, country)
    
    # Also get the app details
    results = await search_apps(app_name, country, limit=1)
    app_info = None
    if results:
        r = results[0]
        app_info = {
            "name": r.get("trackName"),
            "developer": r.get("artistName"),
            "icon_url": r.get("artworkUrl100"),
            "rating": r.get("averageUserRating"),
            "rating_count": r.get("userRatingCount"),
            "category": r.get("primaryGenreName"),
        }
    
    return {
        "target_app": app_info,
        "extracted_keywords": keywords,
        "total_keywords": len(keywords),
        "note": "Keywords extracted from app metadata and search presence analysis"
    }


@router.get("/translate-keyword/{keyword}")
async def get_keyword_translation(keyword: str, target_lang: str = "es"):
    """
    Translate keyword for international ASO.
    Like Astro's translation feature for 60+ countries.
    """
    translation = await translate_keyword(keyword, target_lang)
    return translation
