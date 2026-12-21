# FRAME Student Film Challenge

The project uses Next.js, TypeScript, Prisma and PostgreSQL. The public page reads event settings from the database and displays the deadline countdown. The student area supports account flows, video staging and Google Drive links.

## Local setup

1. Install Node.js 20 or newer and pnpm.
2. In this folder run `pnpm install`.
3. Copy `.env.example` to `.env` and supply the database connection and service values for your environment.
4. Run `pnpm exec prisma migrate deploy` to apply the included migrations.
5. Run `pnpm exec prisma generate` and `pnpm db:seed` to generate the client and initialize event settings.
6. Run `pnpm dev` and open the local address printed by Next.js.

## Event settings

The `EventSettings` row with ID `main` holds the name, topic, rules, prizes, eligibility, banner, deadline, timezone and submission controls. Update these values in PostgreSQL to change the public page. The seed creates placeholder settings.

## Background work

The Drive worker processes staged video jobs with `pnpm worker:drive`. The email worker processes queued messages with `pnpm worker:email`. The Sheets worker processes queued rows with `pnpm worker:sheets`. Run workers periodically in an environment that can access the database. The current Drive staging implementation uses local disk, so the web process and Drive worker must share that filesystem.

For Sheets, set `GOOGLE_SHEET_ID` and `GOOGLE_SHEET_TAB` to the destination spreadsheet and a dedicated tab. The worker uses the existing Google service account integration. It writes a header and uses a stable row number for each submission. Run `pnpm worker:sheets --all` to queue existing submissions for another sync. Jobs retry with a delay and stop after five attempts.

Email delivery uses Resend and the configured sender. A database trigger queues registration emails when a student record is created. Templates may be stored in `EmailTemplate` using the keys `registration`, `submission_confirmation`, `status_update` and `announcement`. Available substitutions are `{{name}}`, `{{eventName}}`, `{{status}}` and `{{message}}`.

## Deployment

Use a PostgreSQL instance and deploy the Next.js app with its environment values. Apply migrations with `pnpm exec prisma migrate deploy` during release. For deployment on Vercel, local staged files do not persist between invocations. A shared object store and a separately scheduled worker are needed for reliable large uploads.

## Implementation status

The database module contains paginated submission queries, overview counts, review updates, activity records, settings updates, announcement queueing and CSV and Excel XML generation. The admin screen still displays sample data. These operations need a working admin interface and access controls before they can be used with student records.

Full admin workflows and production upload storage remain unfinished. The platform needs those features and an independent review of access controls and privacy handling before collecting real student data.

## Project layout

- `src/app` contains pages and API routes.
- `src/lib` contains database and integration functions.
- `src/workers` contains worker entry points.
- `prisma` contains the schema, migrations and seed.
