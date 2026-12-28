# BrightPath deployment

## Hosted demo

The [public application](https://brightpath-ppdk.vercel.app/) runs on Vercel and connects to Oracle FreeSQL using the same Oracle repositories as the local build. Keep `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`, `JWT_SECRET` and `BLOB_READ_WRITE_TOKEN` in the project's production environment. Enter the database password literally in the hosting settings. Never put credentials in Git.

The hosted schema is already populated. Do not run the demo seed or integration tests against it. Use an isolated local schema for testing. Uploaded files go to a public Blob store, so use only non-sensitive teaching assets. All users of the hosted site share the same records.

Git pushes skip automatic builds. For manual releases, use a clean checkout linked to `xk9/brightpath-ppdk`. Run `vercel deploy --prod --skip-domain`, check login, class access, the lesson catalog and uploads on the candidate URL, then run `vercel promote <candidate-url>`. Retain the previous deployment for rollback.

## Local deployment on Windows

BrightPath runs on one computer with Oracle Database Free. The app listens on 127.0.0.1. No cloud account or public deployment is required.

## First run from GitHub

Follow the [Windows quick start](../README.md#download-and-run-on-windows). Use Oracle Free with SQL*Plus on PATH and the FREEPDB1 service on port 1521. The launcher asks before creating a dedicated BRIGHTPATH_DEMO user. The SYSTEM password goes directly to SQL*Plus. The app saves its own random password and session secret in the ignored `.env` file. Never submit this file or share a ZIP of a configured installation.

The launcher cannot replace an existing database user. When updating a previous download, keep your existing `.env` and `local-uploads` on the same computer. Use the manual path for a different database service or schema.

## Manual setup

Skip this section if automatic setup succeeded. Connect as an administrator to the target pluggable database in SQL*Plus. If you already have a dedicated schema with the required privileges, skip the SQL.

```sql
ACCEPT app_password CHAR PROMPT 'Local BrightPath password: ' HIDE
SET VERIFY OFF
CREATE USER BRIGHTPATH IDENTIFIED BY "&app_password" QUOTA 100M ON USERS;
UNDEFINE app_password
GRANT CREATE SESSION, CREATE TABLE TO BRIGHTPATH;
```

Open PowerShell in the folder containing `package.json` and run

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Set `ORACLE_USER`, `ORACLE_PASSWORD` and `ORACLE_CONNECT_STRING` in `.env`. For a new installation, put the random string in `JWT_SECRET`. Run the following for an empty demo schema only.

```powershell
npm run db:setup
npm run db:seed
npm run build
npm start
```

If setup stops after creating `.env`, fix the reported issue before resuming at the failed step. Keep the generated credentials. If `sqlplus` is missing, add Oracle's bin folder to PATH and reopen the launcher. If the demo user already exists, recover the matching `.env` or use a different schema.

## Start a demonstration

1. Confirm OracleServiceFREE and the Oracle listener are running. Allow the database to finish starting after a reboot.
2. Double-click [Start-BrightPath.cmd](../Start-BrightPath.cmd) in the project folder and leave the window open. It installs missing dependencies and builds the application on first use.
3. Open the [student screen](http://127.0.0.1:3000/) and [staff login](http://127.0.0.1:3000/teacher/login) in the browser on this computer. Use the same address throughout the demo to keep browser storage consistent.
4. Stop a foreground server with Ctrl+C. After changing application code, stop the server, run `npm run build` and start again.

## Data and offline use

Oracle stores classes, activities and results. Keep `.env` private. Back up the Oracle schema and the `local-uploads` directory together. Local uploads remain outside Git and survive application rebuilds.

Open an assigned activity while connected to the local application before testing offline behaviour. Use the browser's offline mode to simulate losing access to the server. Restore connectivity and verify the result in the teacher report. Disconnecting the computer from the internet alone leaves localhost reachable.

Separate local installations do not synchronise with the website. If a local instance is explicitly pointed at FreeSQL it shares database records, but its uploaded files still stay on that computer. Use the public site for shared demonstrations.
