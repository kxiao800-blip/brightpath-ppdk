# BrightPath PPDK — submission note

CKS221/CSE341 Software Architecture and Design · Group 6 · submitted 2026-10-24

| | |
| --- | --- |
| Live application | https://brightpath-ppdk.vercel.app |
| Source repository | https://github.com/kxiao800-blip/brightpath-ppdk (private; contributors are invited by the owner) |
| Latest commit at submission | `2d39ce3` — picture library upgrade (T1.4) |
| Product requirements | `docs/PRD-BrightPath-PPDK-v3.md` |
| Task plan and acceptance evidence | `docs/DEV-TASKS-BrightPath-PPDK.md`, `docs/evidence/` |

## 1. What is being submitted

BrightPath PPDK is an offline-first learning PWA for children with special needs
at PPDK USM. It has four picture-based activity engines (pairing, listen-and-pick,
counting, jigsaw), a child tablet flow with a star wall instead of percentages,
and a teacher dashboard for tablet binding, classes, child profiles, activity
authoring, assignment and per-child reports. Everything in this note is running
on the live URL above; the source and its history are in the repository.

## 2. Who did what

| Member | Contribution |
| --- | --- |
| Project lead (name / matric no. to be completed with the A1 member list) | Requirements analysis, architecture and data model, all application code, test suites, deployment, acceptance evidence and progress updates |
| Group members named in the A1 report | Written report and presentation material (handled outside this repository) |
| AI development assistant | Pair-programming support: scaffolding, implementations, tests, documentation drafts, review |

The software deliverable itself was built by the project lead. The two fields in
the first row are the only blanks to fill before handing this note in.

## 3. Repository access and credentials

- The repository is **private**; access is granted by invitation from the owner.
  There is no shared password and no personal access token stored in the project.
- `.env` and `.env.local` are git-ignored. Only `.env.example` (placeholder keys,
  no values) is committed.
- Runtime secrets — the Neon database URLs, the JWT signing secret and the Vercel
  Blob token — exist only as environment variables in Vercel (Production and
  Preview) and in the owner's local `.env`.
- A scan of the working tree and the commit history found no passwords, API
  tokens or database credentials.
- The three demo accounts (`admin@`, `farah@`, `tan@brightpath.test`, password
  `Test1234!`) and all class, child and result data are fictional.
- Uploaded teaching pictures live in a public Vercel Blob store; the app warns
  teachers not to upload children's faces or personal information.

## 4. Where each requirement is evidenced

| Requirement | Where to look |
| --- | --- |
| Working end-to-end software | Live URL; demo accounts below; `README.md` |
| Offline resilience (works without Wi-Fi, results sync later) | `docs/evidence/T7-offline-cold-start.md` |
| Usability and accessibility (large targets, audio prompts, no percentages) | `docs/evidence/T9.3-usability-checklist.md` |
| Modularity (new engine without touching the core) | `docs/evidence/T9.5-modularity.md`, `docs/evidence/T10.1-puzzle.md` |
| Security (three-role RBAC, 29-case matrix) | `docs/evidence/T9.4-security-matrix.md` |
| Performance (interaction latency) | `docs/evidence/T9.2-performance.md` |
| Deployment and picture uploads | `docs/evidence/T1.6-deployment-and-T10.2-uploads.md` |
| Picture library and attribution | `ATTRIBUTION.md`, `docs/evidence/T1.4-gallery.md` |
| Automated quality gates | 239 tests in 27 files; `npm run typecheck`, `npm run lint`, `npm run build` all pass |
| Demo video | Pending — needs a physical tablet recording (T11.1) |

## 5. Known limitations

- Offline cold-start evidence, ten-round offline repetition and device
  performance sampling were collected on desktop Chrome; recordings on an
  Android tablet and an iPad are still outstanding (T9.1, T9.2).
- The demo video (T11.1) cannot be produced without the physical tablets.
- Teacher uploads and the picture library are stored publicly by design for
  classroom illustration, not for personal data.

## 6. Running it

```bash
npm install
cp .env.example .env      # DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run db:setup
npm run db:seed
npm run dev
```

Demo accounts: `admin@brightpath.test` (admin), `farah@brightpath.test` and
`tan@brightpath.test` (teachers), password `Test1234!`. Class codes `SUN2026`
and `RAIN2026` are used when binding a tablet.
