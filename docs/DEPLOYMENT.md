# BrightPath: GitHub, Vercel and picture uploads

Verified on 2026-10-23:

- Production: https://brightpath-ppdk.vercel.app
- Private repository: https://github.com/kxiao800-blip/brightpath-ppdk
- Vercel Hobby project: `xk9/brightpath-ppdk`, GitHub integration on `main`
- Public Blob store: `brightpath-images`, connected to all three environments
- All 234 tests, TypeScript, lint and production build passed
- Live upload, byte-for-byte download, lesson persistence and student assignment passed

Acceptance details: `docs/evidence/T1.6-deployment-and-T10.2-uploads.md`.

Use a **personal private GitHub repository** and a **Vercel Hobby** project.
Hobby cannot connect to a private repository owned by a GitHub organization.
GitHub CLI browser authorization replaces the need to copy a PAT into chat.

Import the repository in Vercel, keep the Next.js preset, and use `npm run build`.
The build generates the Prisma client before compiling Next.js.

Configure these as server-side environment variables:

| Variable | Source |
| --- | --- |
| `DATABASE_URL` | Existing Neon pooled connection in local `.env` |
| `DIRECT_URL` | Existing direct connection in local `.env` |
| `JWT_SECRET` | New random production secret, at least 32 bytes |
| `BLOB_READ_WRITE_TOKEN` | Added when the Blob store is connected |

Never use `NEXT_PUBLIC_` for these values. Local secrets and `.vercel/` are
git-ignored. Do not reseed the existing database as part of deployment.

In the Vercel project's **Storage** tab, create a **Public Blob** store. Connect
Production and Preview, plus Development for local upload testing. Vercel adds
`BLOB_READ_WRITE_TOKEN`; redeploy afterwards.

Teachers can upload PNG, JPEG or WebP course pictures up to 3 MB from question
and answer pickers. The API checks the staff session, file size, MIME type and
file signature. Random filenames prevent overwrites. The editor stores
`/media/...` URLs, which participate in the existing offline course download.
Public store images are retrievable by URL; use it for teaching illustrations.
The built-in library still works without Blob.

Acceptance: confirm the repository is Private; open the HTTPS deployment;
sign in as a teacher; upload, save, reopen and assign a picture activity;
download it on a student device and check that the picture works offline.

Sources: [Vercel Git limits](https://vercel.com/docs/git#deploying-private-git-repositories),
[Blob setup](https://vercel.com/docs/vercel-blob/using-blob-sdk),
[server uploads](https://vercel.com/docs/vercel-blob/server-upload).
