# Hospital Project

Offline, hospital-local patient-flow system for reception, doctor, lab, pharmacy, and management.

## Phase 1

- Patient registration with a lifelong patient ID and separate visit records
- Doctor queue, consultation, lab ordering, report review, and prescriptions
- Extra-simple lab workflow
- Pharmacy dispensing and visit completion
- Individual staff logins and strict server-side role access
- Management reports with Excel/PDF export (planned in the reports milestone)
- No cloud or internet dependency in production

Billing and pharmacy inventory are intentionally deferred to Phase 2.

## Stack

- Frontend: React, Vite, TypeScript
- Backend/API: Node.js, Express, TypeScript
- Database: PostgreSQL
- ORM and migrations: Prisma

## Repository structure

```text
apps/
  web/       React frontend
  api/       Express API and Prisma database schema
docs/        Architecture, permissions, roadmap, and setup notes
```

## Local development

Prerequisites: Node.js 20+, npm, and PostgreSQL 15+.

1. Install dependencies:

   ```bash
   npm install
   ```

   Do **not** run `npm audit fix --force`. It can install breaking major
   versions (for example, Prisma 8) that this project has not been migrated
   to. The root `package.json` already approves the exact install scripts
   needed by Prisma, esbuild, and fsevents for newer npm versions.

2. Copy the environment example and edit the database URL and secrets:

   ```bash
   cp .env.example .env
   cp .env.example apps/api/.env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env` and
   `Copy-Item .env.example apps/api/.env`.

3. Create the database tables and generate the Prisma client:

   ```bash
   npm run db:migrate
   npm run db:generate
   ```

4. Seed departments, sample lab tests, sample medicines, and the first admin:

   ```bash
   npm run db:seed
   ```

   Set `SEED_ADMIN_USERNAME` and a strong `SEED_ADMIN_PASSWORD` in `apps/api/.env`
   before seeding. Never use the example password in a hospital.

5. Start the API and frontend in separate terminals:

   ```bash
   npm run dev:api
   npm run dev:web
   ```

6. Open `http://localhost:5173`.

The frontend also includes clearly labelled role-screen previews so the team can
review the UI before the full workflow modules are connected.

## Production direction

One central hospital computer runs PostgreSQL and the backend as background
services. The backend serves the built frontend. Reception, doctor, lab,
pharmacy, and management computers only need a browser on the hospital LAN.
Services must start automatically after reboot without waiting for a desktop
login. See `docs/architecture.md`.
