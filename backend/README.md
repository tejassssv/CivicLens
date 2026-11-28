# Backend

FastAPI service for CivicLens. Run it from the repository root so Python imports the backend as a package:

```powershell
py -m venv backend\venv
backend\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
backend\venv\Scripts\python.exe -m uvicorn backend.main:app --reload
```

In VS Code, select `backend/venv/Scripts/python.exe` as the Python interpreter. The service uses persistent SQLite and local image storage until Supabase credentials are configured.

Open the API explorer at http://127.0.0.1:8000/docs. To enable hosted storage, copy the example to `backend\.env`, run `database/schema.sql` in Supabase, and set `SUPABASE_URL` to the project API URL (`https://<project-ref>.supabase.co`) and `SUPABASE_SERVICE_ROLE_KEY` to a server-side key. Do not use the Supabase dashboard URL. Set `GROQ_API_KEY` for image analysis; the default `GROQ_MODEL=qwen/qwen3.8-27b` supports image input and JSON mode. Set `ADMIN_API_KEY` for status updates. Keep `.env` private and never commit service-role keys.

Run backend tests from the repository root:

```powershell
backend\venv\Scripts\python.exe -m unittest backend.test_backend -v
```

See [the API contract](../documentation/api_documentation.md) for request formats and responses.
