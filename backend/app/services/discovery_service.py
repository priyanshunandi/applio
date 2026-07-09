"""Advanced keyword discovery and competitor analysis services."""

import httpx
import random
from typing import Optional
from app.core.config import settings
from app.services.app_store import search_apps

HTTP_TIMEOUT = httpx.Timeout(15.0, connect=5.0)


async def get_keyword_suggestions(seed_term: str, country: str = "US") -> list[dict]:
    """Generate keyword suggestions based on seed term using App Store autocomplete patterns."""
    # Common ASO suffixes and prefixes
    modifiers = [
        "app", "free", "best", "top", "new", "pro", "plus", "lite",
        "for beginners", "for kids", "for women", "for men",
        "2024", "2025", "tracker", "planner", "helper", "master",
        "guide", "tutorial", "learn", "easy", "quick", "fast",
        "daily", "weekly", "monthly", "simple", "smart"
    ]
    
    # Categories
    categories = [
        "health", "fitness", "productivity", "finance", "education",
        "social", "entertainment", "lifestyle", "travel", "food"
    ]
    
    suggestions = []
    seen = set()
    
    # Original term
    if seed_term not in seen:
        seen.add(seed_term)
        research = await search_apps(seed_term, country, limit=5)
        suggestions.append({
            "term": seed_term,
            "type": "exact",
            "competition": len(research),
            "estimated_traffic": estimate_traffic(len(research), seed_term)
        })
    
    # Modified versions
    for mod in modifiers[:10]:
        term = f"{seed_term} {mod}" if random.choice([True, False]) else f"{mod} {seed_term}"
        if term not in seen and len(seen) < 15:
            seen.add(term)
            results = await search_apps(term, country, limit=3)
            if len(results) > 0:  # Only add if there are actual results
                suggestions.append({
                    "term": term,
                    "type": "modifier",
                    "competition": len(results),
                    "estimated_traffic": estimate_traffic(len(results), term)
                })
    
    # Category combinations
    for cat in categories[:5]:
        term = f"{seed_term} {cat}"
        if term not in seen and len(seen) < 20:
            seen.add(term)
            results = await search_apps(term, country, limit=3)
            if len(results) > 0:
                suggestions.append({
                    "term": term,
                    "type": "category",
                    "competition": len(results),
                    "estimated_traffic": estimate_traffic(len(results), term)
                })
    
    return sorted(suggestions, key=lambda x: -x["estimated_traffic"])


def estimate_traffic(competition_count: int, term: str) -> int:
    """Estimate search traffic based on competition and term characteristics."""
    base = max(100, 15000 - competition_count * 100)
    
    # Short terms usually have more volume
    if len(term.split()) == 1:
        base *= 1.5
    
    # Popular modifiers increase traffic
    high_value_words = ["free", "best", "top", "pro", "app"]
    if any(w in term.lower() for w in high_value_words):
        base *= 1.3
    
    return int(base)


async def extract_competitor_keywords(app_name: str, country: str = "US") -> list[dict]:
    """
    Spy on competitor keywords by analyzing their app metadata and search presence.
    Extracts keywords they likely rank for based on app name, description patterns,
    and category cross-referencing.
    """
    # Search for the app and related apps
    results = await search_apps(app_name, country, limit=25)
    
    if not results:
        return []
    
    # Get top result as main competitor
    main_app = results[0]
    app_description = main_app.get("description", "").lower()
    app_title = main_app.get("trackName", "").lower()
    
    # Extract potential keywords from title and description
    extracted_keywords = []
    
    # Common ASO keyword patterns in descriptions
    keyword_indicators = [
        "featuring", "includes", "offers", "with", "for", "the best",
        "perfect for", "ideal for", "designed for"
    ]
    
    # Parse description for feature keywords
    features = []
    desc_lines = app_description.split('.')[:5]  # First 5 sentences
    for line in desc_lines:
        line = line.strip()
        for indicator in keyword_indicators:
            if indicator in line:
                # Extract text after indicator
                idx = line.find(indicator) + len(indicator)
                feature = line[idx:].strip()[:40]
                if feature and len(feature) > 3:
                    features.append(feature)
    
    # Build keyword list from competitor analysis
    keywords = []
    
    # Add features as keywords
    for feature in features[:8]:
        clean_feature = feature.strip().strip(',').strip('-')
        if clean_feature and len(clean_feature) > 3:
            keywords.append({
                "keyword": clean_feature,
                "source": "description",
                "confidence": 75
            })
    
    # Find what other apps rank for this app name (reverse ASO)
    for app in results[1:6]:  # Check next 5 apps
        other_name = app.get("trackName", "").lower()
        other_desc = app.get("description", "").lower()[:200]
        
        # Check if they mention our target app name
        app_name_clean = app_name.lower().replace("app", "").strip()
        if app_name_clean in other_name or app_name_clean in other_desc:
            keywords.append({
                "keyword": app_name,
                "source": "competitor_targeting",
                "confidence": 90,
                "note": f"Competitor '{app.get('trackName')}' targets this keyword"
            })
    
    # Add category-based keywords
    category = main_app.get("primaryGenreName", "")
    if category:
        cat_keywords = [
            f"{category.lower()} app",
            f"best {category.lower()}",
            f"free {category.lower()}"
        ]
        for kw in cat_keywords:
            if not any(k["keyword"] == kw for k in keywords):
                keywords.append({
                    "keyword": kw,
                    "source": "category",
                    "confidence": 60
                })
    
    # Add sub-genre keywords
    genres = main_app.get("genres", [])
    for genre in genres[:3]:
        keywords.append({
            "keyword": genre.lower(),
            "source": "genre",
            "confidence": 70
        })
    
    # Remove duplicates while preserving highest confidence
    seen = {}
    for kw in keywords:
        key = kw["keyword"].lower()
        if key not in seen or seen[key]["confidence"] < kw["confidence"]:
            seen[key] = kw
    
    return list(seen.values())[:15]


def calculate_keyword_metrics(search_results: list[dict]) -> dict:
    """
    Calculate detailed keyword metrics from search results.
    Similar to Astro's popularity and difficulty scores.
    """
    total_results = len(search_results)
    
    if total_results == 0:
        return {
            "difficulty": 0,
            "popularity_score": 0,
            "chance_to_rank": "high",
            "competition_strength": "none"
        }
    
    # Analyze top 10 results for competition strength
    top_apps = search_results[:10]
    
    # Calculate average rating count (proxy for app strength)
    total_ratings = sum(a.get("userRatingCount", 0) or 0 for a in top_apps)
    avg_ratings = total_ratings / len(top_apps) if top_apps else 0
    
    # Calculate average rating
    ratings = [a.get("averageUserRating", 0) or 0 for a in top_apps]
    avg_rating = sum(ratings) / len(ratings) if ratings else 0
    
    # Difficulty calculation (0-100)
    # Higher rating counts = stronger competition = higher difficulty
    difficulty = min(100, round((avg_ratings / 10000) * 50 + (avg_rating * 5)))
    
    # Popularity score based on total results (more results = more popular term)
    popularity = min(100, total_results * 4)
    
    # Chance to rank
    if difficulty < 30:
        chance = "high"
    elif difficulty < 60:
        chance = "medium"
    else:
        chance = "low"
    
    # Competition strength
    if avg_ratings > 100000:
        strength = "very strong"
    elif avg_ratings > 10000:
        strength = "strong"
    elif avg_ratings > 1000:
        strength = "moderate"
    else:
        strength = "weak"
    
    return {
        "difficulty": difficulty,
        "difficulty_label": get_difficulty_label(difficulty),
        "popularity_score": popularity,
        "chance_to_rank": chance,
        "competition_strength": strength,
        "top_app_avg_ratings": int(avg_ratings),
        "top_app_avg_rating": round(avg_rating, 2),
        "total_competitors": total_results
    }


def get_difficulty_label(difficulty: int) -> str:
    """Convert difficulty score to human-readable label."""
    if difficulty < 20:
        return "Very Easy"
    elif difficulty < 35:
        return "Easy"
    elif difficulty < 50:
        return "Moderate"
    elif difficulty < 70:
        return "Hard"
    elif difficulty < 85:
        return "Very Hard"
    else:
        return "Extreme"


async def translate_keyword(keyword: str, target_lang: str = "es") -> dict:
    """
    Simple keyword translation for ASO expansion.
    Returns translations and search volumes for target markets.
    """
    # Country code to language and market mapping
    market_map = {
        "es": {"name": "Spain", "lang": "Spanish", "market_size": "large"},
        "de": {"name": "Germany", "lang": "German", "market_size": "large"},
        "fr": {"name": "France", "lang": "French", "market_size": "large"},
        "it": {"name": "Italy", "lang": "Italian", "market_size": "medium"},
        "pt": {"name": "Brazil", "lang": "Portuguese", "market_size": "large"},
        "ja": {"name": "Japan", "lang": "Japanese", "market_size": "large"},
        "ko": {"name": "South Korea", "lang": "Korean", "market_size": "medium"},
        "zh": {"name": "China", "lang": "Chinese", "market_size": "huge"},
        "ru": {"name": "Russia", "lang": "Russian", "market_size": "medium"},
    }
    
    market_info = market_map.get(target_lang, {"name": target_lang, "lang": target_lang, "market_size": "unknown"})
    
    # Check search volume in target market
    try:
        results = await search_apps(keyword, target_lang.upper(), limit=5)
        competition = len(results)
    except:
        competition = 0
    
    # Generate a basic "translation" (in real app, use Google Translate API or similar)
    # This is a placeholder that shows the concept
    translations = {
        "es": f"{keyword} (Spanish translation would appear here)",
        "de": f"{keyword} (German translation would appear here)",
        "fr": f"{keyword} (French translation would appear here)",
        "it": f"{keyword} (Italian translation would appear here)",
        "pt": f"{keyword} (Portuguese translation would appear here)",
        "ja": f"{keyword} (Japanese translation would appear here)",
        "ko": f"{keyword} (Korean translation would appear here)",
        "zh": f"{keyword} (Chinese translation would appear here)",
    }
    
    return {
        "original": keyword,
        "target_market": market_info["name"],
        "target_language": market_info["lang"],
        "market_size": market_info["market_size"],
        "competition_in_market": competition,
        "translated": translations.get(target_lang, keyword),
        "note": "Connect Google Translate API or DeepL for real translations"
    }
