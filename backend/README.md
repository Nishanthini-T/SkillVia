# Backend setup

## Local development

Follow the [Windows development setup](../README.md#start-local-development-on-windows)
to configure PostgreSQL and JWT settings and start both applications.
For manual backend startup, run `mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev`
from this directory. The API listens on port `8080` by default. The `dev` profile allows the two
exact Vite origins, `http://localhost:8081` and `http://127.0.0.1:8081`.
`CORS_ALLOWED_ORIGINS` can override this with comma-separated, exact browser
origins. For production, set that variable to only the deployed frontend's
exact origin; wildcard origins are rejected.

## Tests

Create a separate, disposable PostgreSQL database before running tests:

```sh
createdb skillvia_test
```

On Windows, the equivalent is `psql -U postgres -c "CREATE DATABASE skillvia_test;"`.
Set `TEST_DB_PASSWORD` (or `DB_PASSWORD`) to the PostgreSQL password before running tests.

The test profile is activated automatically and its JDBC URL is pinned to the
database name `skillvia_test`. Optional `TEST_DB_HOST`, `TEST_DB_PORT`,
`TEST_DB_USERNAME`, and `TEST_DB_PASSWORD` variables configure the PostgreSQL
server and credentials without changing that database name. At test startup,
`test-schema.sql` initializes the schema in `skillvia_test`. It drops and
recreates that database's `public` schema. Never set the test host to a
production server or point the test profile at a database containing records
you need to keep.

Run the suite from this directory with `mvn test`.

## Paginated API contract

The following authenticated GET endpoints return a page object even when clients
omit pagination parameters. `page` is zero-based and defaults to `0`.
`size` defaults to `20` and accepts `1` through `100`. Invalid pagination,
sort fields, and sort directions return HTTP 400.

| Endpoint | Filters | Sort fields | Default sort |
| --- | --- | --- | --- |
| `/api/connections` | `status` (default `ACCEPTED`), `search` (peer name or code), `college`, `department`, `category`, `skill`, `availability`, `minimumRating` (1–5) | `peerName`, `connectedAt`, `requestedAt`, `respondedAt`, `connectionId` | `connectedAt` descending |
| `/api/connections/requests/received` and `/api/connections/requests/sent` | `status` (default `PENDING`), `search` (peer name, code, or request message) | `requestedAt`, `respondedAt`, `connectedAt`, `connectionId` | `requestedAt` descending |
| `/api/practice-tasks/me` | required `role` (`created` or `assigned`), `status`, `difficulty`, `search` (title or skill) | `createdAt`, `updatedAt`, `dueAt`, `title`, `difficulty`, `status` | `createdAt` descending |
| `/api/exchange-sessions/me` | `period` (`upcoming` or `past`, based on scheduled date/time), `status`, `exchangeType`, `search` (title or skill) | `scheduledDate`, `startTime`, `createdAt`, `updatedAt`, `title`, `status` | `scheduledDate,startTime` descending |
| `/api/feedback/given` and `/api/feedback/received` | `rating` (1–5), `skill`, `days` (1–365), `search` | `createdAt`, `overallRating`, `feedbackId` | `createdAt` descending |

Set `sort` to one field or a comma-separated list in priority order.
`direction=asc` or `direction=desc` applies to all fields and defaults to
`desc`. The database appends the record ID as the final sort key in the
same direction unless the sort already includes it. Connections Name A–Z
uses `GET /api/connections?sort=peerName&direction=asc`. PostgreSQL orders
by the other participant's lowercased name using the database collation,
then by `connectionId`, before slicing the page.

Each response includes `content`, `page`, `size`, `totalElements`,
`totalPages`, `first`, `last`, `hasNext`, and `hasPrevious`. Totals count
all matching rows accessible to the caller. An out-of-range page returns
HTTP 200 with empty `content` and the filtered totals. Offset pagination
can shift across requests if records change between them.

`GET /api/connections/filter-options` lists available values across the
caller's accepted connections. `GET /api/feedback/statistics`,
`GET /api/profiles/me/statistics`, and `GET /api/dashboard/statistics` return
caller-scoped aggregates independently of the current page and filters.

`GET /api/conversations/{conversationId}/messages` is participant-scoped
and uses the same page and size defaults and limits. It orders ascending
by `sentAt` then `messageId` and returns the page fields through `last`,
omitting `hasNext` and `hasPrevious`. `GET /api/conversations` returns a
conversation summary array.

## Database migrations

Production schema changes are managed by Flyway from
`src/main/resources/db/migration`. A fresh database is initialized automatically
when the backend starts: the first migration creates the schema, the next seeds
the skill catalogue, and later migrations apply incremental changes. Hibernate
schema generation remains disabled. Do not run `test-schema.sql` against a
development or production database.

For an existing local or cloud database, do not enable automatic baselining.
First take and verify a restorable backup, then restore it to a disposable
database and compare its schema (including constraints, indexes, identity
columns, and generated columns) with the initial migration. Only if the schema
matches that migration should Flyway be baselined at version `1`; this records
the existing schema without running the initial create-tables migration. Run
the remaining migrations against the restored copy and verify application
reads and writes before repeating the procedure in the target environment. If
the schema differs, stop and write a reviewed, data-preserving reconciliation
migration instead of baselining or dropping objects. The catalogue seed uses
conflict-safe inserts and leaves existing catalogue rows unchanged.

After confirming an existing schema matches V1, run the Flyway CLI from the
`backend` directory against the restored copy. Supply `FLYWAY_URL`,
`FLYWAY_USER`, and `FLYWAY_PASSWORD` through a secret manager or protected
environment, and set `FLYWAY_LOCATIONS` to
`filesystem:src/main/resources/db/migration`. Run `flyway baseline
-baselineVersion=1`, then `flyway migrate`. Do not put database passwords in
command-line arguments or enable `baselineOnMigrate` to bypass schema review.

For a fresh cloud database, leave Flyway baselining disabled and deploy with a
database role that can create schema objects and the Flyway history table.
Flyway applies all migrations on startup. Back up the database before applying
later production migrations and review potentially locking changes separately.

The Flyway integration test creates a temporary schema inside the
`skillvia_test` database, verifies the migrated schema and seed, and removes
only that temporary schema. The test database name is fixed in the test profile;
`TEST_DB_HOST` and `TEST_DB_PORT` must point to a disposable test PostgreSQL
instance, never a production server.

## Render and Vercel

Deploy the backend on Render with `SERVER_PORT` supplied by the platform,
`DATABASE_URL` in JDBC form (`jdbc:postgresql://...`), database credentials, and a strong `JWT_SECRET`. Set
`CORS_ALLOWED_ORIGINS` to the exact Vercel frontend origin, for example
`https://your-project.vercel.app`; add each custom domain explicitly. In Vercel,
set `VITE_API_URL` to the Render API URL ending in `/api`, then rebuild the
frontend. Wildcard CORS origins are rejected.
