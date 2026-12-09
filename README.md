# The Lost & Found Detective

A full-stack AI-assisted lost-and-found platform for campuses and public spaces.

## Stack

- React 19, Vite 8, TypeScript, Tailwind/Vite integration, Framer Motion, Lucide, React Router, TanStack Query
- Express 5, TypeScript, Zod, JWT, bcrypt, Multer, OpenAI SDK
- Supabase PostgreSQL migrations and RLS; local development fallback with SQLite
- Vercel, Render, and Supabase deployment targets

## Start locally

```bash
npm run install:all
npm run dev:backend
npm run dev:client
```

Open `http://localhost:5173`. The API is at `http://localhost:4000/api`.

## Environment

Copy `backend/.env.example` into `backend/.env`. Copy `client/.env.example` into `client/.env`.

- `OPENAI_API_KEY`: enables real OpenAI vision analysis. Without it, the backend clearly reports `development-fallback`.
- `JWT_SECRET`: required in production.
- `SUPABASE_*`: reserved for production database/storage integration.
- `DATABASE_PATH`: optional local SQLite path.

## Core API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/dashboard/stats`
- `POST /api/items/lost`
- `POST /api/items/found`
- `GET /api/matches`
- `GET /api/notifications`
- `POST /api/matches/:id/verification/start`
- `POST /api/matches/:id/verification/submit`
- `POST /api/matches/:id/recover`
- `GET /api/admin/analytics`

## Matching

The weighted engine uses: image 40%, description 25%, location 15%, date/time 10%, category 10%. Deterministic description, location and category/time scores are calculated locally. OpenAI vision mode is marked separately in match records; the development fallback never invents an AI confidence claim.

## Tests

```bash
npm test
npm run build
```
