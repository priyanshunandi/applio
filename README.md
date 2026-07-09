# SimpleASO

App Store intelligence focused on the features that matter for ASO:

- **Keyword research** with live App Store results
- **Tracked keywords** with daily rank movement
- **Review insights** and sentiment trends
- **Competitor watch** across markets

Inspired by [AppGrowKit](https://www.appgrowkit.com/) — without screenshot generation or localization tooling.

## Quick start

Double-click these from the project folder:

- **`start-backend.bat`** — starts API on http://localhost:8000
- **`start-frontend.bat`** — starts UI on http://localhost:3000

Or manually:

### 1. Backend (port 8000)

```bash
cd backend
python -m pip install -r requirements.txt
python run.py
```

**Important:** After code changes, restart the backend so new API routes load. If Keyword Workspace shows errors, stop the old terminal (Ctrl+C) and run again.

On first startup the backend auto-seeds demo data (Headspace + competitors) so the UI works immediately.

To re-seed manually:

```bash
cd backend
python -m app.seed
```

### 2. Frontend (port 3000)

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## API

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Backend status + counts |
| `GET /api/keywords/workspace/{app_id}` | Astro-style keyword workspace for an app |
| `POST /api/keywords/workspace/{app_id}/refresh` | Refresh workspace metrics from App Store |
| `GET /api/keywords/preview?q=...` | Single-keyword Astro-style preview |
| `GET /api/reviews/summary/{app_id}` | Sentiment & topic summary |
| `POST /api/reviews/fetch` | Pull live reviews from App Store RSS |
| `POST /api/apps/register` | Register your app |
| `GET /api/competitors/compare/{app_id}` | Competitor comparison |

## Architecture

- **Backend**: FastAPI + SQLite + httpx (iTunes Search/Lookup/RSS APIs)
- **Frontend**: Next.js + Recharts
- **Rank updates**: Daily scheduler + manual refresh button
