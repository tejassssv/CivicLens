# Frontend

React + Vite application.

## Setup
```bash
cd frontend
npm install
npm run dev
```

Create a local `.env` from `.env.example`. Never commit real credentials.

## Netlify

The repository root contains a `netlify.toml` that builds and publishes this
frontend. Set the Netlify environment variable `VITE_API_URL` to the public
base URL of the separately hosted FastAPI backend before deploying. Without it,
the frontend uses the local development URL.
