# Nightowls AI Receptionist — Phase 1 (Foundation)

A private single-admin management SaaS foundation for **Nightowls AI Receptionist**, built with React + Vite + Tailwind CSS on the frontend, Node.js + Express (ES Modules) on the backend, and Supabase Auth.

> **Scope:** Phase 1 implements secure admin-only authentication, hardened API scaffolding, health & identity verification endpoints, and the dashboard shell. Database tables, Sarvam/Meta integrations, and client modules will be added in subsequent phases.

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Lucide Icons, `@supabase/supabase-js`
- **Backend:** Node.js (ESM), Express, Helmet, CORS, `express-rate-limit`, Pino, Zod, `@supabase/supabase-js`
- **Testing:** Vitest, Supertest

---

## Prerequisites

- **Node.js** v20+ (LTS recommended) and **npm**
- A **Supabase** account and project

---

## Supabase Setup

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. **Disable public signups:**
   - Go to **Authentication → Providers → Email** (or **Authentication → Sign In / Providers**).
   - Turn **OFF** **"Allow new users to sign up"** (this app has no public registration flow).
3. **Create the admin user manually:**
   - Go to **Authentication → Users → Add user → Create new user**.
   - Enter the administrator's email and a strong password, and check **Auto Confirm User**.
4. **Gather your keys** from **Project Settings → API**:
   - **Project URL** (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`) — safe for the frontend
   - **service_role / secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — **backend only!**

---

## Environment Configuration

### Never Commit Secrets

- All `.env` and `.env.*` files (except `.env.example`) are ignored by `.gitignore`.
- **Never** place `SUPABASE_SERVICE_ROLE_KEY` in `frontend/` or any `VITE_*` variable. Anything prefixed with `VITE_` is embedded into the public client bundle.
- **Never** commit real keys, tokens, or passwords to version control.

### 1. Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in the values:

```env
PORT=4000
NODE_ENV=development
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
ADMIN_EMAILS=admin@yourdomain.com
FRONTEND_ORIGIN=http://localhost:5173
TRUST_PROXY=0
```

- `ADMIN_EMAILS`: Comma-separated list of allowlisted administrator emails (case-insensitive).
- `FRONTEND_ORIGIN`: Allowed frontend origin(s), comma-separated if multiple.
- `TRUST_PROXY`: Optional proxy hop count (`0` locally, defaults to `1` in `production`).

### 2. Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` and fill in the values:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_URL=http://localhost:4000
```

---

## Running Locally

### Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### Start Development Servers

Run in two separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:4000)
cd backend
npm run dev
```

```bash
# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## Running Tests

```bash
cd backend
npm test
```

To build the frontend for production:

```bash
cd frontend
npm run build
```

---

## Phase 1 Acceptance Checklist

- [ ] `npm test` in `backend/` passes all Vitest + Supertest specs.
- [ ] Backend starts cleanly and `GET /api/health` returns `200` with `{ status: "ok", service: "nightowls-backend", time }`.
- [ ] `GET /api/auth/me` without a Bearer token returns `401`.
- [ ] Logging in with an allowlisted Supabase admin user succeeds and renders the Overview page with the admin's email.
- [ ] Logging in with a valid Supabase user whose email is **not** in `ADMIN_EMAILS` is rejected with `403`, signed out, and shown `"This account is not authorised."`
- [ ] Requests from an unallowed `Origin` do not receive an `Access-Control-Allow-Origin` header.
- [ ] `frontend/` contains zero references to `SERVICE_ROLE` in source or built bundle (`dist/`).
- [ ] Responsive layout works cleanly at `360px`, `768px`, and `1280px` widths.
- [ ] No console errors in the browser during login, navigation, and logout.
