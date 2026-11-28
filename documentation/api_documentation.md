# API Contract (initial)

Base URL: http://127.0.0.1:8000

- GET /health — health check
- POST /complaints — planned multipart complaint submission (image, latitude, longitude, description)
- POST /analyze — planned image analysis
- GET /complaints — planned complaint listing
- GET /complaints/{id} — planned complaint details
- PATCH /complaints/{id} — planned status/update operation
- GET /dashboard/stats — planned dashboard summary

Only GET / and GET /health are implemented in the starter backend. Keep frontend and backend field names synchronized before implementing remaining endpoints.
