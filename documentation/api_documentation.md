# CivicLens API

Base URL: `http://127.0.0.1:8000`
Interactive documentation: `/docs`

By default, the backend uses a persistent local SQLite database and stores uploaded images in `backend/uploads/`. Configure Supabase to use the hosted PostgreSQL table and private Storage bucket instead. `/health` reports the active storage mode.

The FastAPI routes are unprefixed (for example, `/complaints`). During local frontend development, Vite proxies `/api/*` to this backend and removes the `/api` prefix. For a deployed frontend, set `VITE_API_URL` to the backend origin and configure `FRONTEND_URL` on the backend.

## Endpoints

### `GET /` and `GET /health`

The health endpoint returns API and dependency configuration:

```json
{
  "status": "healthy",
  "storage": "sqlite",
  "ai_analysis": "not_configured"
}
```

### `POST /analyze`

Multipart form upload with one `image` file. Supported formats: JPEG, PNG, WebP; maximum size: 5 MB. Returns validated AI suggestions (`issue_type`, `description`, `severity`, `confidence`, and `recommended_action`). Requires `GEMINI_API_KEY`; the default `gemini-3.5-flash-lite` model supports image input and structured JSON output. AI output is advisory and must be reviewed by an administrator.

### `POST /complaints`

Accepts `application/json` or `multipart/form-data`. Multipart supports an optional `image` file plus the complaint fields. Latitude and longitude are required. If Gemini is configured, an uploaded image is analyzed; user-provided issue fields take precedence. Without Gemini, provide both `issue_type` and `description`.

```json
{
  "issue_type": "Pothole",
  "description": "Large pothole on the road",
  "latitude": 23.2599,
  "longitude": 77.4126,
  "severity": "High",
  "confidence": 0.92,
  "safety_risk": 40
}
```

Returns the saved complaint, generated ID/timestamps, estimated priority (0-100), image URL, and IDs of potential nearby duplicates. Duplicate reports are flagged, never automatically merged.

### `GET /complaints`

Returns paginated complaints:

- `status`: optional status filter
- `issue_type`: optional category filter
- `limit`: 1-100 (default 50)
- `offset`: zero-based (default 0)

The response contains `items`, `total`, `limit`, and `offset`.

### `GET /complaints/{id}`

Returns one complaint. A valid but unknown UUID returns 404.

### `PATCH /complaints/{id}`

Admin-only. Include the `X-Admin-Key` header matching the server-side `ADMIN_API_KEY`. At least one field is required:

```json
{
  "status": "In Progress",
  "severity": "High",
  "safety_risk": 75
}
```

Supported update fields: `status`, `severity`, `description`, `issue_type`, `safety_risk`, `confirmation_count`.

### `GET /dashboard/stats`

Returns totals by complaint status and issue category.

## Validation and errors

- Coordinates must be within valid latitude/longitude ranges.
- Severity: `Low`, `Medium`, `High`, `Unknown`.
- Status: `Submitted`, `Acknowledged`, `In Review`, `In Progress`, `Resolved`, `Rejected`.
- Images must match their declared MIME type, be non-empty, and be no larger than 5 MB.
- 400/401/404/413/415/422 identify invalid requests, missing admin authorization, missing records, or invalid uploads.
- 502 indicates Gemini failure; 503 indicates missing production configuration or unavailable persistence.

## Supabase setup

1. Run `database/schema.sql` in the Supabase SQL editor. It creates the complaints table and private `complaint-images` bucket.
2. Set `SUPABASE_URL` to the project API URL (`https://<project-ref>.supabase.co`) and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`. Do not use the dashboard URL. Keep the service-role key on the backend; never put it in React or commit `.env`.
3. Configure `GEMINI_API_KEY` for image analysis and `ADMIN_API_KEY` for status updates.
4. Restart the backend and check `/health`; it should report `"storage": "supabase"`.

Local SQLite data persists in `backend/civiclens.db`; local images are served through `/uploads/{filename}`. Set `APP_ENV=production` to require Supabase rather than silently using local storage.
