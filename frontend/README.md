# Frontend

React + Vite application for the CivicLens REST API.

## Setup

```powershell
cd frontend
npm install
npm run dev
```

By default, Vite proxies `/api/*` to `http://127.0.0.1:8000` and removes the `/api` prefix so the frontend and backend route paths stay aligned. Set `CIVICLENS_API_TARGET` in a local `.env` if the backend listens elsewhere.

For a deployed frontend, set `VITE_API_URL` to the backend origin and configure the backend `FRONTEND_URL` to the deployed frontend origin. Do not put Supabase service-role or admin keys in frontend environment variables.

To update complaint statuses, configure `ADMIN_API_KEY` only in `backend/.env` and enter it in the Admin Dashboard's key field. The key is kept in page memory and sent only with admin status requests.

## Netlify deployment

The repository root contains a `netlify.toml` that builds this frontend from
`frontend` and publishes its `dist` output. Set Netlify's `VITE_API_URL` to the
public origin of the Render FastAPI service (for example,
`https://civiclens-api.onrender.com`) and trigger a new production deploy.
Configure the backend's `FRONTEND_URL` to the deployed Netlify site origin.
`VITE_API_URL` is public; never put Gemini, Supabase service-role, or admin
keys in frontend settings. See `backend/README.md` for Render setup.
