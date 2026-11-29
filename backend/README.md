# Backend

FastAPI service for CivicLens. Run it from the repository root so Python imports the backend as a package:

```powershell
py -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
backend\venv\Scripts\python.exe -m uvicorn backend.main:app --reload
```

In VS Code, select `backend/venv/Scripts/python.exe` as the Python interpreter. The service uses persistent SQLite and local image storage until Supabase credentials are configured.

Open the API explorer at http://127.0.0.1:8000/docs. To enable hosted storage, copy the example to `backend\.env`, run `database/schema.sql` in Supabase, and set `SUPABASE_URL` to the project API URL (`https://<project-ref>.supabase.co`) and `SUPABASE_SERVICE_ROLE_KEY` to a server-side key. Do not use the Supabase dashboard URL. Set `GEMINI_API_KEY` for image analysis; the default `GEMINI_MODEL=gemini-3.5-flash-lite` supports image input and structured JSON output. Set `ADMIN_API_KEY` for status updates. Keep `.env` private and never commit service-role keys.

The current REST API uses `public.complaints` and the private `complaint-images` bucket created by `database/schema.sql`. The `backend/0001_civiclens_schema.sql` through `0003_search_rpc.sql` files belong to the older `civic_reports` prototype and are not used by this API; do not treat them as a substitute for `database/schema.sql`.

Run backend tests from the repository root:

```powershell
backend\venv\Scripts\python.exe -m unittest backend.test_backend -v
```

See [the API contract](../documentation/api_documentation.md) for request formats and responses.

For Netlify deployment, host the FastAPI backend separately. Set `FRONTEND_URL`
on the backend to the deployed Netlify site origin so browser requests pass CORS.
The frontend's public `VITE_API_URL` is set in the root `netlify.toml`; update it
there if the backend URL changes. Do not put Supabase credentials in the
frontend or Netlify build config.

## Deploy the backend to Render

The repository root `render.yaml` defines a Python web service on the `main`
branch. In Render, create a Blueprint from this repository and provide fresh
values for `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and
`ADMIN_API_KEY` when prompted. Use the Supabase project URL only, without
`/rest/v1/`; run `database/schema.sql` in that project before deploying.
`APP_ENV=production` requires Supabase so complaint data is not stored on
Render's temporary filesystem. Do not copy secrets into the repository.

After Render finishes deploying, open its service URL and confirm `/health`
returns HTTP 200 with `"storage": "supabase"`. Then deploy the frontend from
the repository so Netlify builds it with the configured `VITE_API_URL`. The
Render `FRONTEND_URL` is preconfigured for the current Netlify site and must be
changed if its domain changes.

The Blueprint currently uses Render's free plan for a no-cost preview. Free
web services spin down after inactivity and can take about a minute to wake;
their local filesystem is also temporary. This can cause the site to display
demo mode during wake-up. Use an always-on paid plan for a production site.
