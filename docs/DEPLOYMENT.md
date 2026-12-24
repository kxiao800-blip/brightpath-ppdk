# Local deployment on Windows

BrightPath runs on one computer with Oracle Database Free. The app listens on 127.0.0.1. No cloud account or public deployment is required.

## First run from GitHub

Sign in with an account that has access to [the private repository](https://github.com/kxiao800-blip/brightpath-ppdk). On the main branch, select **Code → Download ZIP** and extract the archive, or clone it with Git. Open a terminal in the folder containing `package.json`.

Install [Node.js](https://nodejs.org/) 22.12 or later and [Oracle Database Free](https://www.oracle.com/database/free/). If you already have a dedicated application schema, use it. Otherwise, connect as a database administrator to the local **FREEPDB1** service in SQL*Plus. For a fresh installation, create a dedicated user once. Choose a private password at the prompt.

```sql
ACCEPT app_password CHAR PROMPT 'Local BrightPath password: ' HIDE
SET VERIFY OFF
CREATE USER BRIGHTPATH IDENTIFIED BY "&app_password" QUOTA 100M ON USERS;
UNDEFINE app_password
GRANT CREATE SESSION, CREATE TABLE TO BRIGHTPATH;
```

Follow the [setup commands](../README.md#run-locally) using the new user's password. Generate a local JWT secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Copy the output into `.env` on this computer. Each checkout has its own configuration. Use a separate demo schema for the fictional seed data.

## Start a demonstration

1. Confirm OracleServiceFREE and the Oracle listener are running. Allow the database to finish starting after a reboot.
2. Double-click [Start-BrightPath.cmd](../Start-BrightPath.cmd) in the project folder and leave the window open. It installs missing dependencies and builds the application on first use. For a new checkout, complete the [initial setup](../README.md#run-locally) first.
3. Open the [student screen](http://127.0.0.1:3000/) and [staff login](http://127.0.0.1:3000/teacher/login) in the browser on this computer. Use the same address throughout the demo to keep browser storage consistent.
4. Stop a foreground server with Ctrl+C. After changing application code, stop the server, run `npm run build` and start again.

## Data and offline use

Oracle stores classes, activities and results. Keep `.env` private. Back up the Oracle schema and the `local-uploads` directory together. Local uploads remain outside Git and survive application rebuilds. No Vercel Blob token is required.

Open an assigned activity while connected to the local application before testing offline behaviour. Use the browser's offline mode to simulate losing access to the server. Restore connectivity and verify the result in the teacher report. Disconnecting the computer from the internet alone leaves localhost reachable.

The earlier public demo is separate. Local changes do not sync to it. Historical evidence may refer to that deployment.
