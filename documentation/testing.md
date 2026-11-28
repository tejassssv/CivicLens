# Testing Checklist

- [ ] Frontend starts with npm run dev
- [ ] Backend starts with uvicorn main:app --reload
- [ ] GET /health returns healthy
- [ ] Image upload rejects unsupported formats and oversized files
- [ ] AI output is schema-validated; uncertain images request human review
- [ ] Complaint persists and can be retrieved
- [ ] Duplicate candidates are flagged, not auto-merged
- [ ] Admin-only actions require authorization
- [ ] Status changes appear in citizen tracking
