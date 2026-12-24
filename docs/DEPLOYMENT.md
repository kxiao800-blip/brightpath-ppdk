# Oracle Cloud cutover

The application uses Oracle only. The existing [Vercel demo](https://brightpath-ppdk.vercel.app) is still on its earlier Neon release. Until the target is ready, leave the existing production domain and database in place. [vercel.json](../vercel.json) skips Git builds when Oracle settings are missing. The Next.js configuration also rejects incomplete Vercel settings.

## Prepare a separate target

1. Choose an [Always Free Autonomous Database](https://docs.oracle.com/en-us/iaas/autonomous-database-serverless/doc/autonomous-always-free.html). Create a dedicated empty application schema with login, table creation privileges and tablespace quota. Use the application user for BrightPath.
2. Use the Oracle Cloud connection descriptor for the low service over TCPS. Keep the local Oracle settings in `.env`. Put only the target credentials in the ignored file `.env.oracle-cloud` using `ORACLE_USER`, `ORACLE_PASSWORD` and `ORACLE_CONNECT_STRING`. For mutual TLS, supply `ORACLE_WALLET_PEM` (contents of ewallet.pem) and `ORACLE_WALLET_PASSWORD`. Keep wallet files outside the checkout.
3. Run `npm ci` from the root. Check the target before applying the schema. Existing shell variables take precedence over an env file. Leave the application tables empty. Do not run the demo seed.

```sh
node --env-file=.env.oracle-cloud --require tsx/cjs scripts/db-setup.ts
```

## Rehearse and transfer

Use the Vercel CLI linked to `xk9/brightpath-ppdk`. The production environment supplies the source `DATABASE_URL`. Run the transfer before adding any Oracle variables to Vercel.

```sh
vercel env run -e production -- node --env-file=.env.oracle-cloud --require tsx/cjs scripts/import-neon.ts check
```

The [importer](../scripts/import-neon.ts) reads nine tables in one read-only snapshot. It maps column names, flags and dates, preserves the original IDs and compares each row. The check uses private temporary tables and rolls back. It tests column compatibility. Target constraints are enforced during the actual import.

1. Back up the source, let tablets sync and pause all writes on the old release. Keep writes paused until the new release is verified. A snapshot excludes later changes.
2. Repeat the command with `apply` instead of `check`. It requires TCPS, locks each target table and aborts if any already has rows. All inserts commit together after verification. Keep the source database intact.
3. Set the Oracle variables on Vercel, keeping the existing `JWT_SECRET` and optional Blob token. Never use a public environment variable for credentials. Build with `npm run build`. Use a candidate deployment with the production domain held back.
4. Verify a staff sign-in, administrator access, student binding, lesson counts, historical stars and offline sync with a test student. Promote the verified deployment and reopen writes. If validation fails, keep the earlier deployment live. Reconcile any new writes before switching databases again.

The local rehearsal verified 1,102 records across nine tables. Counts may change before cutover. The cloud import and hosted Oracle sign-in still need verification.

## Optional uploads

Connect a public Vercel Blob store to supply `BLOB_READ_WRITE_TOKEN`. Use public teaching illustrations only. PNG, JPEG and WebP uploads up to 3 MB are served through `/media/...`. The bundled gallery works without Blob.
