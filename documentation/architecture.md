# CivicLens Architecture

Citizen React UI -> Vite `/api` proxy -> FastAPI -> Gemini 3.5 Flash-Lite vision analysis + SQLite (local) or Supabase `public.complaints` and private image storage -> Admin React dashboard.

AI outputs (category, description, estimated severity, confidence) are suggestions. Administrators review and can override them. Duplicate matches are flags for review, not automatic merges.

The REST API uses `database/schema.sql`. The older `civic_reports` Supabase-auth prototype remains separate and is not used by this application flow.
