# Deployment Guide

## 1. Supabase

1. Create a Supabase project.
2. Run `supabase/migrations/001_initial_schema.sql` in the SQL editor.
3. Create a private `item-images` storage bucket if the migration did not create it.
4. Record the project URL, anon key, and service-role key. Never expose the service-role key in the client.

## 2. OpenAI

Create an API key in OpenAI. Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL=gpt-4o-mini` on Render. The backend reports `development-fallback` until a key is configured.

## 3. Render backend

1. Push the repository to GitHub.
2. Create a Render Web Service from `/backend` or use `backend/render.yaml`.
3. Set `NODE_ENV=production`, `JWT_SECRET`, `CLIENT_URL`, `OPENAI_API_KEY`, and Supabase values.
4. Set build command `npm install && npm run build`.
5. Set start command `npm start`.
6. Confirm `/api/health` returns status `ok`.

Note: Render local disk is ephemeral. Uploads and SQLite are development fallbacks only. Production should use Supabase Storage and PostgreSQL.

## 4. Vercel frontend

1. Import the GitHub repository.
2. Set Root Directory to `client`.
3. Set `VITE_API_URL` to the Render API base, for example `https://your-api.onrender.com/api`.
4. Deploy using the existing Vite build settings.
5. `vercel.json` preserves client-side routes.

## 5. Authentication and security

Set a strong random `JWT_SECRET` on Render. Configure CORS with the exact Vercel origin. Do not commit `.env` files or credentials.

## 6. Verification checklist

- Health endpoint responds.
- Registration and login work.
- Lost/found submissions persist.
- Upload MIME and size validation work.
- Matches are stored without duplicate key combinations.
- Verification answers are not exposed in API results.
- Recovery records persist.
- Production uses HTTPS and Supabase RLS.
