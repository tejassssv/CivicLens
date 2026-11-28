# Backend

FastAPI service for CivicLens.

## Setup (Windows)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

API docs: http://127.0.0.1:8000/docs
Copy `.env.example` to `.env` and add credentials locally. Never commit `.env`.

For a deployed frontend, set `CORS_ORIGINS` to its origin (comma-separated for
multiple origins), for example `https://your-site.netlify.app`.
