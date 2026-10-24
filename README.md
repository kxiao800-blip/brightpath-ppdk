# BrightPath PPDK

An accessible, offline-first learning PWA for children with special needs at
PPDK USM — built as a Next.js 15 full-stack app (CKS221/CSE341 Group 6).

Children get one big-tap login, four picture-based activity engines, spoken
instructions in English and Malay, a star wall instead of percentages, and a
tablet that keeps working when the school Wi-Fi does not. Teachers get a
dashboard to set up tablets, manage classes and child profiles, author their
own activities, assign them, and read simple per-child reports.

## What it does

**Child tablet**
- Device setup with a teacher present: class code → avatar wall → one-shot
  teacher confirmation; nothing adult is stored on the tablet.
- Four engines, all driven by the same contract: pair-the-picture,
  listen-and-pick, count-the-objects, and a drag-and-drop jigsaw.
- No-penalty hint ladder (look again → show the answer → do it together),
  system text-to-speech (English / Malay with install guidance), and three-star
  scoring that never shows a percentage.
- Offline-first: activities and pictures are cached, finished runs queue in
  IndexedDB, and stars sync automatically when the network returns.

**Teacher dashboard**
- Classes with human-friendly class codes, child profiles (name + avatar),
  tablet binding history, and admin-only teacher account management.
- Activity authoring from a 69-picture bundled library, revisioned edits,
  and soft deletes that never rewrite a child's past history.
- Assign to one child or a class; per-child report with current vs. answered
  revision, best stars, and full run history.

**Admin**
- Teacher accounts: create, reset password. Every other teacher route is
  role-guarded (`teacher` / `admin`).

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 15 App Router, React 19, Tailwind CSS v4 |
| Data | Prisma 6 + Neon Postgres over the **HTTP driver** (`@neondatabase/serverless`) |
| Auth | JWT (jose) — student session 12 h, teacher session 8 h, RBAC helpers |
| Offline | Service worker (app shell only, never `/api/*`) + Dexie (IndexedDB) |
| Tests | Vitest 5 — unit + real-database integration suites |

The runtime uses Neon's HTTP driver on purpose: it survives networks that block
raw PostgreSQL TLS on port 5432. The trade-off is **no interactive
transactions**, so all writes are `find` + `create`/`update` — never `upsert`,
`$transaction`, or `updateMany`.

## Run it locally

Requirements: Node 20+, a Neon (or compatible) Postgres database, npm.

```bash
npm install
cp .env.example .env      # fill DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run db:setup          # apply prisma/migrations/*.sql idempotently
npm run db:seed           # fictional demo data
npm run dev               # http://localhost:3000
```

`npm run db:setup` is a small custom migration runner; `npm run db:migrate:sql`
regenerates the initial SQL from `schema.prisma` if you change the data model.

Demo accounts (all data is fictional):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@brightpath.test` | `Test1234!` |
| Teacher | `farah@brightpath.test` | `Test1234!` |
| Teacher | `tan@brightpath.test` | `Test1234!` |

Class codes: `SUN2026` (Adi, Maya, Dani, Lisa), `RAIN2026` (Ravi, Nana, Ben,
Cinta).

## Quality gates

```bash
npm run typecheck
npm run lint
npm test                  # 239 tests across 27 files (unit + live-DB integration)
npm run build
```

The integration suites talk to the real database and clean up after themselves.
`tests/helpers/load-env.ts` loads `.env` for Vitest.

## Deploy

- Live: https://brightpath-ppdk.vercel.app
- Private repository: https://github.com/kxiao800-blip/brightpath-ppdk
- Vercel project: `xk9/brightpath-ppdk` (Hobby), connected to the `main` branch.

The app is a standard Next.js deployment and is designed for Vercel's free
tier. Set `DATABASE_URL`, `DIRECT_URL` and `JWT_SECRET` in the project
environment and apply migrations with `npm run db:setup` if needed. Preserve
an existing database; seed only a new demo database. The built-in library
ships 69 classroom pictures under `public/gallery`; their origin and licence
terms are recorded in `ATTRIBUTION.md`. For teacher uploads, connect a public
Vercel Blob store and set the server-only `BLOB_READ_WRITE_TOKEN`. PNG, JPEG
and WebP pictures up to 3 MB are supported, including offline course downloads.
See `docs/DEPLOYMENT.md` for repository setup, deployment and acceptance steps.

## Layout

```
src/app/(student pages)        /  /bind  /home  /home/activities/[assignmentId]
src/app/teacher                dashboard, classes, students, content, reports
src/app/api                    student + teacher + binding routes
src/engines                    contract, dispatcher, registry, scoring, 4 engines
src/lib/services               business logic (auth, classes, students, content…)
src/lib/offline                device token, IndexedDB cache/queue, sync client
prisma                         schema, SQL migrations, seed
tests/unit | tests/integration
docs                           PRD, task plan, evidence archive
```

The engine contract (`src/engines/types.ts` + `dispatcher.ts` + `registry.ts` +
`scoring.ts`) is the stable core: adding an engine means writing one module and
one registration line — the dispatcher, registry and scoring have not changed
since the first engine shipped. See `docs/evidence/T9.5-modularity.md` and
`docs/evidence/T10.1-puzzle.md`.

## Security notes

- `.env` is git-ignored; only `.env.example` is committed.
- Student tokens are bound to an active device binding; unbinding invalidates
  them server-side immediately.
- Tablet binding requires a teacher credential at confirmation time, and no
  teacher credential is ever stored in browser storage.
- Teacher APIs reject student tokens; admin-only routes are role-checked.
  The 29-case matrix is archived in `docs/evidence/T9.4-security-matrix.md`.

## Documentation

- `docs/PRD-BrightPath-PPDK-v3.md` — product requirements
- `docs/DEV-TASKS-BrightPath-PPDK.md` — milestone and task plan
- `docs/SUBMISSION.md` — one-page submission note (contributions, access, URLs)
- `ATTRIBUTION.md` — picture library origin and licence
- `docs/evidence/` — acceptance evidence (security, performance, usability,
  modularity, puzzle, gallery)
