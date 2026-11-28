# CivicLens Architecture

Citizen React UI -> FastAPI -> Gemini image analysis + Supabase database/storage -> Admin React dashboard.

AI outputs (category, description, estimated severity, confidence) are suggestions. Administrators review and can override them. Duplicate matches are flags for review, not automatic merges.
