# SkillVia

SkillVia is a peer-to-peer skill exchange platform. Members list what they can
teach and what they want to learn, find peers, and coordinate learning together.

## Features

- Profiles, a skill catalogue, preferences, and weekly availability
- Peer recommendations, connection requests, and conversations
- Scheduled skill exchanges, practice tasks and submissions, and peer feedback
- JWT-based sign-in and account registration

## Stack and architecture

| Layer | Technology | Location |
| --- | --- | --- |
| Web app | React, TypeScript, TanStack Start and Router, Vite, Tailwind CSS | `frontend/` |
| REST API | Java 17+, Spring Boot, Spring Security, Spring Data JPA, Maven Wrapper | `backend/` |
| Data | PostgreSQL and Flyway migrations | `backend/src/main/resources/db/migration/` |

The web app calls the Spring REST API. Spring Security authenticates API
requests with JWTs, and the service and repository layers read and write
PostgreSQL. Flyway initializes a new database and manages schema changes.

Keep local HTTP requests that contain credentials or bearer tokens in
`test-api.http`, which Git ignores.

## Start local development on Windows

Install Git, JDK 17 or newer, Node.js 22.12+ or 24+ with npm, and PostgreSQL
with its command-line tools on PATH. The first install needs access to the npm
registry and Maven Central. The Maven Wrapper supplies Maven.

With PostgreSQL running, create a database if you do not already have one.

```powershell
createdb -h localhost -U postgres -W skillvia
```

Use your PostgreSQL role in that command if it differs from `postgres`. See the
[backend setup](backend/README.md#database-migrations) before using a database
with an existing schema.

From the root of your clone, set the database password and generate a JWT key
for this PowerShell session.

```powershell
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'PostgreSQL password' -AsSecureString)).Password
$skillViaJwtBytes = New-Object byte[] 32
$skillViaRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $skillViaRng.GetBytes($skillViaJwtBytes) } finally { $skillViaRng.Dispose() }
$env:JWT_SECRET = [Convert]::ToBase64String($skillViaJwtBytes)
```

For a JWT key that survives restarts, save it and the database password under
**Edit environment variables for your account** in Windows. Generating a new
key invalidates tokens signed with the previous key. Set `DB_USERNAME` if your
role differs from `postgres`, and `DATABASE_URL` if your JDBC URL differs from
`jdbc:postgresql://localhost:5432/skillvia`. The launcher checks the current
shell, then the Windows user and machine environments. The example files
document the settings. Keep real values in your local environment.

Install the frontend dependencies and start both services.

```powershell
npm.cmd --prefix frontend ci
.\Start-Dev.ps1
```

Open [localhost:8081](http://localhost:8081/login) or
[127.0.0.1:8081](http://127.0.0.1:8081/login) after the script prints that
SkillVia is ready. The launcher uses Spring's `dev` profile and sets Vite's API
URL to `http://127.0.0.1:8080/api`. It checks the API and PostgreSQL, checks
login CORS from both browser origins, and loads both frontend login URLs.
Press Ctrl+C in the launcher terminal to stop both servers.

If startup fails, check `.dev-logs/backend.log`, `.dev-logs/frontend.log`,
and their corresponding `.error.log` files. Stop any older development server
holding port 8080 or 8081 before retrying. If you develop from an IDE without
the launcher, configure its Spring run target with the `dev` profile and use
the local Vite API URL above.

## Regression tests

Follow the [test database setup](backend/README.md#tests) before running the
backend suite. It uses the disposable `skillvia_test` database.

```powershell
Push-Location backend
.\mvnw.cmd test
Pop-Location
npm.cmd --prefix frontend run build
```
