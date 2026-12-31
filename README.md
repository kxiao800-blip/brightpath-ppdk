# BrightPath PPDK

BrightPath is an offline-capable learning app for children at PPDK USM. This is the CKS221/CSE341 Group 6 implementation for Assignment 1's design.

## Online demo

[Student tablet](https://brightpath-ppdk.vercel.app/) · [Staff login](https://brightpath-ppdk.vercel.app/teacher/login) · [Administrator accounts](https://brightpath-ppdk.vercel.app/teacher/teachers)

The hosted version uses a shared Oracle FreeSQL schema and Vercel Blob. Use fictional data and teaching illustrations only. Share demonstration credentials privately. The steps below create a separate local demo.

## Download and run on Windows

1. Install [Node.js](https://nodejs.org/) 22.12+ and [Oracle Database Free](https://www.oracle.com/database/free/) with SQL*Plus. Keep the local Oracle installation password handy.
2. [Download the main branch ZIP](https://github.com/kxiao800-blip/brightpath-ppdk/archive/refs/heads/main.zip) with an authorised GitHub account. Extract the archive completely.
3. Double-click **Start-BrightPath.cmd** in the extracted folder. On a fresh installation, press **Y** to create the local demo. Enter your local Oracle SYSTEM password at the SQL*Plus prompt. Characters stay hidden while typing.
4. Wait for **Ready** and leave the window open. Use the links below on this computer. The first run needs internet access for npm packages. Subsequent launches use the installed files.

[Open the student tablet](http://127.0.0.1:3000/) · [Staff login](http://127.0.0.1:3000/teacher/login) · [Assignment evidence](docs/SUBMISSION.md)

## Try a lesson

1. Sign in as a teacher. Under **Content**, choose a pack or create one with the picture library. Assign it to a child or class and choose Easy or Normal.
2. Open `/bind`, enter the class code and choose the child's avatar. Only the assigned class teacher or an administrator can confirm binding or release the device. For an unassigned class, ask an administrator.
3. Open the activities while connected so the tablet can cache the lesson and pictures. Complete a round offline, reconnect and check the stars on `/home/progress`.
4. Open `/teacher/reports` to review attempts. A replay can improve the best star count for an assignment. It cannot earn those same stars twice.

Administrators sign in through the same staff page. Only an administrator can manage accounts at [Teacher accounts](http://127.0.0.1:3000/teacher/teachers).

A child can retry once for full credit. A second miss reveals the answer. The child still taps the answer to continue, but it no longer counts as independently correct. Each puzzle piece has its own retry.

## Learning library

The [80 preset packs](docs/evidence/learning-library.md) contain **484 question groups**, with 16 packs per learning area. Teachers choose what each child sees. The five activities are picture pairing, listen and pick, counting, jigsaw puzzles and colour matching. Children get spoken English prompts where the device supports them, hints and stars.

To add missing expansion packs to an existing Oracle classroom, publish the bundled images first and run `npm run db:expand` against the intended database. This leaves existing assignments and edited activities unchanged.

| Learning area | Packs | Questions | Example |
| --- | ---: | ---: | --- |
| Literacy | 9 | 56 | Match uppercase and lowercase letters |
| Numeracy | 7 | 50 | Subtract using crossed-out dots |
| Cognitive | 6 | 33 | Continue a shape pattern |
| Communication | 8 | 49 | Ask for a break |
| Living and social skills | 8 | 44 | Put handwashing steps into practice |

## Run locally

The launcher creates the `BRIGHTPATH_DEMO` schema on `localhost:1521/FREEPDB1`, sets up the tables and loads fictional data once. Existing `.env` files are preserved. For custom Oracle services, existing schemas or manual setup, see [local deployment](docs/DEPLOYMENT.md).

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
