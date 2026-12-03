# Ember: Athlete Training Load & Recovery Tracker
 
Ember helps student-athletes log training sessions and daily recovery check-ins, then turns those logs into a weekly workload number so they can see how hard they have been training.
 
- **Live app:** https://client-five-omega-92.vercel.app
- **API health check:** https://ember-athlete-tracker.onrender.com/api/health
- **Repository:** https://github.com/jmaia173/ember-athlete-tracker
- **Jira (key EMBER):** https://jpmascarenhasmaia.atlassian.net/jira/software/projects/EMBER/summary
> **Note for reviewers:** the API runs on Render's free tier and sleeps when idle. The first request after a quiet period can take about a minute. Open the health check link above first, wait for `{"status":"ok"}`, then use the app.
 
## Table of Contents
 
1. [Features](#features)
2. [Reviewer Walkthrough](#reviewer-walkthrough)
3. [Screenshots](#screenshots)
4. [Tech Stack](#tech-stack)
5. [Setup](#setup)
6. [API Reference](#api-reference)
7. [Architecture](#architecture)
8. [Design Patterns](#design-patterns)
9. [Testing](#testing)
10. [CI/CD and Deployment](#cicd-and-deployment)
11. [Troubleshooting and Debugging](#troubleshooting-and-debugging)
12. [Known Limitations](#known-limitations)
13. [Roadmap](#roadmap)
## Features
 
| Jira story | Feature |
| :--- | :--- |
| EMBER-2 | Register, log in, and log out with hashed passwords and JWT sessions |
| EMBER-3 | Log a training session (type, duration, effort 1-10) |
| EMBER-4 | Daily check-in (sleep, soreness, energy), one per day; resubmitting updates it |
| EMBER-5 | Weekly training load (duration x effort, summed Monday to Sunday) for this week and last week |
 
Planned Sprint 2 features (readiness score, edit/delete entries, overload alerts, coach access, charts) are tracked in Jira and listed under [Roadmap](#roadmap).
 
## Reviewer Walkthrough
 
You can verify every current workflow in a few minutes without any setup.
 
1. Open https://ember-athlete-tracker.onrender.com/api/health and wait for `{"status":"ok"}` (up to a minute if the API was asleep).
2. Open https://client-five-omega-92.vercel.app and click **Register**.
3. Create an account with the **athlete** role. Any email works (for example `reviewer@example.com`), with a password of at least 8 characters.
4. On the dashboard, submit the **daily check-in** (sleep 0-24 hours, soreness 1-10, energy 1-10). Submit it again the same day: it updates instead of creating a duplicate.
5. Log a **session** (for example practice, 60 minutes, effort 7). The **weekly load** card updates to 420 (60 x 7).
6. Try invalid input: effort 11, duration 0, or sleep 30. The form shows a validation error and nothing is saved.
7. Log out and try to open the dashboard URL directly. You are redirected to the login page.
8. Register a second account with the **coach** role. The dashboard shows a "coming in a later sprint" message, and athlete data is not accessible to coaches.
## Screenshots
 
| Login | Dashboard | Validation |
| :--- | :--- | :--- |
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Validation error](docs/screenshots/validation-error.png) |
 
## Tech Stack
 
- **Frontend:** React (Vite), React Router
- **Backend:** Node.js 20+, Express 5, Sequelize ORM
- **Database:** SQLite (development and tests), PostgreSQL (production)
- **Auth:** bcryptjs password hashing, JSON Web Tokens (7-day expiry)
- **Testing:** Jest, Supertest
- **CI/CD and hosting:** GitHub Actions, Vercel (client), Render (API and PostgreSQL)
## Setup
 
Requires Node.js 20 or newer.
 
```sh
git clone https://github.com/jmaia173/ember-athlete-tracker.git
cd ember-athlete-tracker
```
 
Run the API and the client at the same time, in two terminal tabs.
 
**Tab 1: API**
 
```sh
cd server
npm install
```
 
Create `server/.env` with these values (use your own long random `JWT_SECRET`):
 
```
PORT=5001
JWT_SECRET=replace-with-a-long-random-string
DATABASE_URL=
CLIENT_URL=http://localhost:5173
```
 
Then start it:
 
```sh
npm run dev
```
 
The API runs at http://localhost:5001. Leave `DATABASE_URL` empty to use a local SQLite file (`server/ember.sqlite`, git-ignored).
 
**Tab 2: Client**
 
```sh
cd client
npm install
```
 
Create `client/.env`:
 
```
VITE_API_URL=http://localhost:5001/api
```
 
Then start it:
 
```sh
npm run dev
```
 
The app runs at http://localhost:5173.
 
### Environment variables
 
| Variable | Where | Purpose |
| :--- | :--- | :--- |
| `PORT` | server | API port (default 5001; macOS uses 5000 for AirPlay) |
| `JWT_SECRET` | server | Secret used to sign login tokens. Keep private, never commit |
| `DATABASE_URL` | server | PostgreSQL URL in production; leave empty for local SQLite |
| `CLIENT_URL` | server | Allowed frontend origin for CORS (no trailing slash) |
| `NODE_ENV` | server | `production` on Render; set to `test` automatically by Jest |
| `VITE_API_URL` | client | Base URL of the API, ending in `/api`. Public by design (Vite exposes `VITE_` variables to the browser) |
 
## API Reference
 
All routes are under `/api`. Routes marked "athlete" require a `Authorization: Bearer <token>` header and the athlete role; they only read and write the logged-in athlete's own rows.
 
| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/health` | public | Health check, returns `{"status":"ok"}` |
| POST | `/auth/register` | public | Create an account (name, email, password min 8, role athlete/coach). 409 on duplicate email |
| POST | `/auth/login` | public | Returns a JWT. 401 `Invalid email or password` on failure |
| GET | `/auth/me` | any user | Returns the current user |
| POST | `/sessions` | athlete | Log a session (type, durationMinutes 1-600, effort 1-10) |
| GET | `/sessions` | athlete | List the athlete's sessions |
| POST | `/checkins` | athlete | Create or update the check-in for a date (sleepHours 0-24, soreness 1-10, energy 1-10). Response includes `updated: true/false` |
| GET | `/checkins` | athlete | Last 30 check-ins |
| GET | `/load/weekly?today=YYYY-MM-DD&tzOffset=minutes` | athlete | `thisWeek`, `lastWeek`, `thisWeekStart`, `lastWeekStart` |
 
Error responses are JSON in the form `{ "error": "message" }` with these status codes: 400 invalid input, 401 missing or invalid token, 403 wrong role, 409 duplicate email.
 
## Architecture
 
```
React client  ->  Express REST API  ->  Sequelize ORM  ->  SQLite (dev/test) / PostgreSQL (prod)
```
 
```
server/src
  config/       database connection (DATABASE_URL -> Postgres, else SQLite)
  models/       User, Session, CheckIn and their associations (data layer)
  routes/       auth, sessions, checkins, load (HTTP layer)
  middleware/   requireAuth (JWT) and requireRole (authorization)
  services/     validation and load calculation (business logic)
  app.js        Express app, CORS, route mounting (exported for tests)
  index.js      database sync and server startup
server/tests    Jest + Supertest unit and API tests
client/src
  services/     api.js: the only place the client calls fetch
  context/      AuthContext (login, register, logout, session restore)
  components/   forms, lists, weekly load card, protected route
  pages/        Login, Register, Dashboard
  utils/        date helpers (local date for week boundaries)
```
 
**Separation of concerns:** models hold data, services hold business rules, routes handle HTTP only, and the React client talks to the API only through `services/api.js`. `app.js` is separate from `index.js` so tests can import the app without opening a port.
 
**Security decisions:**
 
- Passwords are hashed with bcryptjs and never returned (`toSafeJSON` strips the hash).
- Every data route requires a valid JWT, and athlete routes check the role.
- Queries always filter by the logged-in user's id, so one athlete can never read another athlete's data.
- Login returns the same message for a wrong email or wrong password, so accounts cannot be enumerated.
- CORS only allows localhost during development and the configured `CLIENT_URL` in production.
**Timezones:** the client sends its local date and timezone offset so weeks match the athlete's calendar rather than the server's.
 
## Design Patterns
 
### 1. Strategy (implemented): weekly load calculation
 
- **Where:** `server/src/services/loadStrategies.js` and `server/src/services/weeklyLoad.js`
- **How:** `LoadStrategy` defines `calculate(session)`. `DurationEffortStrategy` implements load as duration x effort. `calculateWeeklyLoad` accepts any strategy as an argument.
- **Why:** how "training load" is measured is the part of the domain most likely to change (for example session-RPE variants, or weighting by session type). With Strategy, a new formula is a new class, and the weekly aggregation, routes, and UI stay untouched. It also lets tests exercise each formula in isolation.
### 2. Observer (planned for Sprint 3): overload alerts
 
- **Where:** a Node `EventEmitter` that routes publish to (`session.saved`, `checkin.saved`) and an `AlertService` that subscribes.
- **Why:** the session and check-in routes should not know how alerts work. Publishing an event keeps them decoupled, and new reactions (for example notifying a coach) can be added as new subscribers without editing the routes.
- **Status:** not yet implemented. This section will be updated with file paths when it is merged.
 
## Testing
 
```sh
cd server
npm test                 # run all tests
npm run test:coverage    # with a coverage report
```
 
66 tests in 6 suites cover:
 
- **Unit tests:** load strategy, weekly load and week boundaries, session validation, check-in validation.
- **API integration tests (Supertest, in-memory SQLite):** register and login success and failure, duplicate email, token checks, effort/duration/sleep range errors, one check-in per day, role restrictions (coaches blocked from athlete routes), and athletes only seeing their own data.
Statement coverage is about 90%.
 
**How the test environment works:** `server/jest.config.js` loads `server/tests/setup.js` before every test file. That file sets `NODE_ENV=test`, `JWT_SECRET=test-secret`, and an empty `DATABASE_URL`, so tests always use an in-memory SQLite database and never depend on a local `.env`. This is what makes the suite behave identically on a laptop and on the GitHub Actions runner.
 
**Reading a failure:** Jest prints the test name, the `Expected` and `Received` values, and the line in the test file. For API tests, check the status code first: a `401` where you expected something else usually means authentication setup is wrong, not the route under test.
 
## CI/CD and Deployment
 
### Continuous integration (GitHub Actions)
 
Workflow: `.github/workflows/ci.yml`
 
- **Triggers:** every pull request, and every push to `main`.
- **Steps:** check out the code, set up Node 20, run `npm ci` and `npm test` inside `server/`.
- **Why it helps:** every change is tested before it is merged, broken code is caught in the pull request instead of in production, and `npm ci` verifies that `package-lock.json` installs cleanly from scratch.
### Continuous deployment
 
Both hosts deploy automatically from `main` through their GitHub integrations. No manual deploy step is needed.
 
| Part | Host | Config | Trigger |
| :--- | :--- | :--- | :--- |
| Client | Vercel (root directory `client`) | `client/vercel.json` rewrites all routes to `index.html` so refreshes work | Push to `main` |
| API | Render web service (root directory `server`, build `npm install`, start `npm start`) | `render.yaml` blueprint plus Render PostgreSQL `ember-db` | Push to `main` |
 
**Production environment variables**
 
- **Render:** `NODE_ENV=production`, `DATABASE_URL` (from Render PostgreSQL), `JWT_SECRET` (a separate random value from local), `CLIENT_URL=https://client-five-omega-92.vercel.app` (no trailing slash).
- **Vercel:** `VITE_API_URL=https://ember-athlete-tracker.onrender.com/api`.
**Release flow:** feature branch, pull request, CI passes, merge to `main`, Vercel and Render redeploy. Deployments run in parallel with CI rather than waiting for it, so a branch should only be merged once its CI check is green.
 
**Monitoring:** `GET /api/health` is the uptime check. Render shows API logs and deploy history, and Vercel shows build logs and deployment history.
 
## Troubleshooting and Debugging
 
### Common problems
 
| Problem | Fix |
| :--- | :--- |
| "Cannot reach the server" locally | Start the API (`cd server && npm run dev`) and check that `VITE_API_URL` points to the right port |
| Nothing responds on port 5000 (macOS) | AirPlay Receiver uses it; Ember uses 5001 |
| CORS error on the live site | Set Render's `CLIENT_URL` exactly to the Vercel URL (no trailing slash) |
| Live site calls `localhost` | `VITE_API_URL` was missing or misspelled at build time. Fix it in Vercel and redeploy |
| Live site slow on first load | The Render free tier is waking up; wait about a minute and retry |
| Vite starts on port 5174 | An old Vite process is still running; stop it. The API allows any localhost port in development |
| Refresh gives a 404 on Vercel | Make sure `client/vercel.json` is present |
| Commands fail with "no such file" | You are in the wrong folder. API commands run in `server/`, client commands in `client/` |
 
### Debugging workflow
 
1. **Reproduce.** Check whether it fails locally, on the live site, or only in CI.
2. **Find the layer.** Open the browser DevTools Network tab: a failed request points to the API, a request to the wrong URL points to `VITE_API_URL`. Check the status code (400 validation, 401 auth, 403 role, 409 duplicate, 500 server).
3. **Read the logs.** Locally, read the API terminal. In production, read the Render logs.
4. **Isolate with a test.** Write a failing Jest test that captures the bug, fix the code, and keep the test as a regression guard.
### Case study: CI failed while tests passed locally
 
- **Symptom:** the GitHub Actions run on `main` failed at `npm test` with 17 tests returning `401` instead of the expected status.
- **Diagnosis:** the same failures appeared locally after temporarily moving `server/.env` away. The tests relied on `JWT_SECRET` from a local `.env`, which does not exist on the CI runner. The Jest setup file that should have provided it had never been created.
- **Fix:** added `server/jest.config.js` and `server/tests/setup.js` so tests set their own `NODE_ENV`, `JWT_SECRET`, and `DATABASE_URL`.
- **Lesson:** a test suite must not depend on developer-machine state. To check, hide your `.env` and run `npm test`.
## Known Limitations
 
- The free-tier API sleeps after inactivity.
- No password reset or email verification.
- Sessions and check-ins cannot be edited or deleted yet.
- The coach role exists, but the coach dashboard is not built yet.
- Weeks run Monday to Sunday and are not configurable.
## Roadmap
 
See Jira for the full sprint history and per-story completion notes.
 
- **Sprint 2 features:** daily readiness score, charts of load and readiness, overload alerts, edit/delete entries, coach read-only dashboard with athlete approval.
- **Sprint 3:** more tests, explicit CI/CD documentation, debugging documentation, final documentation pass.
- **Future:** AI-based overload and injury-risk prediction, wearable integration.
 