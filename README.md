# BrightPath PPDK

BrightPath is an offline-capable learning app for children at PPDK USM. This is the CKS221/CSE341 Group 6 implementation for Assignment 1's design.

**First time here?** [Download and set up the Oracle demo](docs/DEPLOYMENT.md#first-run-from-github). On a configured Windows computer, double-click `Start-BrightPath.cmd`. The links below open the app on **your own computer** after it starts.

[Open the student tablet](http://127.0.0.1:3000/) · [Staff login](http://127.0.0.1:3000/teacher/login) · [Assignment evidence](docs/SUBMISSION.md)

## Try a lesson

1. Sign in as a teacher. Under **Content**, choose a pack or create one with the picture library. Assign it to a child or class and choose Easy or Normal.
2. On a tablet, open `/bind`, enter the class code, choose the child's avatar and confirm with a teacher present.
3. Open the activities while connected so the tablet can cache the lesson and pictures. Complete a round offline, reconnect and check the stars on `/home/progress`.
4. Open `/teacher/reports` to review attempts. A replay can improve the best star count for an assignment. It cannot earn those same stars twice.

Administrators sign in through the same staff page. Only an administrator can manage accounts at [Teacher accounts](http://127.0.0.1:3000/teacher/teachers).

## Learning library

The [38 preset packs](docs/evidence/learning-library.md) contain **232 question groups**. Teachers choose what each child sees. The five activities are picture pairing, listen and pick, counting, jigsaw puzzles and colour matching. Children get spoken English prompts where the device supports them, hints and stars.

| Learning area | Packs | Questions | Example |
| --- | ---: | ---: | --- |
| Literacy | 9 | 56 | Match uppercase and lowercase letters |
| Numeracy | 7 | 50 | Subtract using crossed-out dots |
| Cognitive | 6 | 33 | Continue a shape pattern |
| Communication | 8 | 49 | Ask for a break |
| Living and social skills | 8 | 44 | Put handwashing steps into practice |

## Local demonstration

The application and Oracle Database Free run on the same computer. Double-click [Start-BrightPath.cmd](Start-BrightPath.cmd) after initial setup. Keep the window open and use the links above. No cloud subscription is needed. Pictures are stored in `local-uploads/`. See [local deployment](docs/DEPLOYMENT.md) for restarting and offline testing.

## Run locally

For a new computer, follow [First run from GitHub](docs/DEPLOYMENT.md#first-run-from-github) to download the project and create the database user. Use Node.js 22.12+ and a dedicated Oracle schema with table creation privileges and tablespace quota. From the project root in PowerShell, run

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING` and a random `JWT_SECRET` in `.env`. For Oracle Free the example service is `localhost:1521/FREEPDB1`.

```powershell
npm run db:setup
npm run db:seed
npm run build
npm start
```

Open [localhost](http://127.0.0.1:3000). The fictional seed has admin ID `ADM001`, teachers `TCH001` and `TCH002`, and class codes `SUN2026` and `RAIN2026`. See `TEST_PASSWORD` in [the seed](database/seed.ts) for the local demo. Keep classroom data and credentials out of the demo schema.

## Verify changes

```sh
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run build
```

Integration tests write temporary records to Oracle. Run `npm test` for both suites. Use `npm start` to run the production build locally.

## Project map

- [Pages and API routes](src/app) use Next.js 15, React 19 and Tailwind CSS 4.
- [Engines](src/engines) run the lessons. [Services](src/lib/services) handle class access, assignments, results and reports.
- [Offline storage](src/lib/offline) uses Dexie and IndexedDB. The [service worker](public/sw.js) caches pages and static assets.
- [Oracle migrations and presets](database) define the schema and demo content. The [Oracle repositories](src/lib/repositories) handle data access.
- [Deployment](docs/DEPLOYMENT.md) · [Requirements](docs/PRD-BrightPath-PPDK-v3.md) · [Picture credits](ATTRIBUTION.md)
