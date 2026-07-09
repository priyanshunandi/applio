import httpx
from typing import Optional
from app.core.config import settings

HTTP_TIMEOUT = httpx.Timeout(15.0, connect=5.0)


async def search_apps(term: str, country: str = "US", limit: int = 25) -> list[dict]:
    params = {
        "term": term,
        "country": country.lower(),
        "entity": "software",
        "limit": limit,
    }
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        r = await client.get(settings.itunes_search_api, params=params)
        r.raise_for_status()
        data = r.json()
        return data.get("results", [])


async def lookup_app(app_id: str, country: str = "US") -> Optional[dict]:
    params = {
        "id": app_id,
        "country": country.lower(),
        "entity": "software",
    }
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        r = await client.get(settings.itunes_lookup_api, params=params)
        r.raise_for_status()
        data = r.json()
        results = data.get("results", [])
        return results[0] if results else None


def _is_review_entry(entry: dict) -> bool:
    """RSS feed first entry is app metadata, not a review."""
    rating = entry.get("im:rating")
    if isinstance(rating, dict) and rating.get("label"):
        return True
    return False


async def fetch_reviews(app_id: str, country: str = "US", page: int = 1) -> list[dict]:
    url = f"https://itunes.apple.com/{country.lower()}/rss/customerreviews/page={page}/id={app_id}/sortby=mostrecent/json"
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT) as client:
        r = await client.get(url)
        if r.status_code == 404:
            return []
        r.raise_for_status()
        data = r.json()
        feed = data.get("feed", {})
        entries = feed.get("entry", [])
        if not isinstance(entries, list):
            return []
        return [e for e in entries if _is_review_entry(e)]
