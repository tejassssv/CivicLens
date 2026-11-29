# Testing Checklist

- [ ] Frontend starts with npm run dev
- [x] Backend imports in the documented uvicorn backend.main:app mode
- [x] GET /health returns healthy with the configured storage mode
- [x] Image upload rejects unsupported MIME types and mismatched image data
- [ ] Live Gemini image output is schema-validated; run with GEMINI_API_KEY to verify provider integration
- [x] Complaint persists and can be retrieved through SQLite
- [x] Duplicate candidates are flagged, not auto-merged
- [x] Admin-only status updates require X-Admin-Key
- [ ] Status changes appear in citizen tracking

Run automated backend checks from the repository root:

```powershell
backend\venv\Scripts\python.exe -m unittest backend.test_backend -v
```
