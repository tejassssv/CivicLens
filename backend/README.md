# Backend

FastAPI service and the Supabase schema for CivicLens. SQL and the triage function live in this folder.

## FastAPI
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload
```

API docs: http://127.0.0.1:8000/docs

`SUPABASE_KEY` in `.env` is the service-role key. Keep it on the server. Never commit `.env`.

## Supabase, from this folder

Run the SQL in order. These commands talk to the hosted project, so they do not create a local `supabase` directory.

```powershell
cd backend
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db query --linked -f 0001_civiclens_schema.sql
npx supabase db query --linked -f 0002_rls_and_storage.sql
npx supabase db query --linked -f 0003_search_rpc.sql
npx supabase gen types typescript --linked --schema public > database.types.ts
npx supabase secrets set OPENAI_API_KEY=YOUR_KEY OPENAI_BASE_URL=https://api.openai.com/v1 CIVICLENS_CHAT_MODEL=gpt-4o-mini CIVICLENS_EMBEDDING_MODEL=text-embedding-3-small TRIAGE_WEBHOOK_SECRET=YOUR_LONG_RANDOM_SECRET
npx supabase functions deploy triage-report --no-verify-jwt
```

`functions deploy` reads `supabase/functions/triage-report/index.ts` from the project root. The source file in this folder is `triage-report.ts`. Point the CLI at it before the deploy command:

```powershell
cd ..
New-Item -ItemType Directory -Force supabase\functions\triage-report | Out-Null
Copy-Item backend\triage-report.ts supabase\functions\triage-report\index.ts -Force
npx supabase functions deploy triage-report --no-verify-jwt
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are already available inside the function. Do not put the service-role key in a client app.

## Database webhook

In the Supabase dashboard: Database, Webhooks, Create hook.

- Table `public.civic_reports`, event Insert
- Type: HTTP request
- URL: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/triage-report`
- Method: POST
- Header: `x-webhook-secret` = the same value as `TRIAGE_WEBHOOK_SECRET`
- Timeout: 10000 ms or higher. Triage calls a chat model and an embedding model.

The function classifies `category`, writes `ai_summary` and `ai_priority_score` (1–5), stores a 1536-dimension embedding, and skips a row that already has both an embedding and a summary. A non-200 response lets the webhook retry.

## How the pieces connect

1. A signed-in user inserts into `civic_reports` with `reporter_id` equal to their user id, status `open`, and a `geography(Point, 4326)` location. Longitude comes before latitude: `SRID=4326;POINT(lng lat)`.
2. Photos go to the public `report-media` bucket. The object name must start with `{user id}/`. The bucket allows jpeg, png, webp, and gif up to 10 MB.
3. The webhook runs `triage-report.ts`.
4. Duplicate review calls `match_nearby_reports` (default 200 meters, cosine similarity 0.82). `database.py` and `duplicate_detection.py` call that function. Matches are flags. Nothing is merged.

Promote the first admin from the SQL editor, which connects as `postgres`:

```sql
update public.profiles set role = 'admin' where id = 'USER_UUID';
```

After that, only an admin or the service role can change `role`. Reporters can update their own report text and status. Officials and admins can update any report. They cannot overwrite `ai_summary`, `ai_priority_score`, or `embedding`.
