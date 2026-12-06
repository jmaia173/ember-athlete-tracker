# Ember: Athlete Training Load & Recovery Tracker

Ember helps student-athletes log training sessions and daily recovery check-ins. It turns those logs into a weekly training load, a daily readiness score, trend charts, and overload alerts. Athletes can also approve coaches to follow their progress in a read-only dashboard.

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
13. [Future Work](#future-work)

## Features

| Jira story | Feature |
| :--- | :--- |
| EMBER-2 | Register, log in, and log out with hashed passwords and JWT sessions |
| EMBER-3 | Log a training session (type, duration, effort 1-10) |
| EMBER-4 | Daily check-in (sleep, soreness, energy), one per day; resubmitting updates it |
| EMBER-5 | Weekly training load (duration x effort, summed Monday to Sunday) for this week and last week |
| EMBER-6 | Daily readiness score (0-100) with a high / moderate / low level |
| EMBER-7 | Trend charts: weekly load bars (last 4 weeks) and a readiness line chart |
| EMBER-8 | Alerts for load spikes and low or dropping readiness |
| EMBER-9 | Edit and delete past sessions; edit and delete past check-ins |
| EMBER-10 | Coach read-only dashboard of approved athletes' load, readiness, and alerts |
| EMBER-11 | Athletes approve, deny, or revoke coach access |

### How the numbers work

- **Training load** = duration (minutes) x effort (1-10), summed per week (Monday to Sunday).
- **Readiness score** (0-100) = sleep 40% (capped at 8 hours) + energy 30% + low soreness 30%. Levels: **high** 70+, **moderate** 40-69, **low** below 40.
- **Alerts:**
  - *Load spike:* this week's load is at least 1.5x last week's (critical at 2x). Needs training last week to compare against.
  - *Low readiness:* latest score below 40 (critical below 20).
  - *Readiness drop:* latest score is 20+ points below the average of the previous 3 check-ins.

## Reviewer Walkthrough

You can verify every workflow in a few minutes without any setup. Use two browser windows (a normal window and a private window) so you can be an athlete and a coach at the same time.

1. Open https://ember-athlete-tracker.onrender.com/api/health and wait for `{"status":"ok"}` (up to a minute if the API was asleep).
2. **Athlete:** open https://client-five-omega-92.vercel.app, click **Register**, and create an account with the **athlete** role. Any email works (for example `athlete-review@example.com`), with a password of at least 8 characters.
3. Submit the **daily check-in** with sleep 0, soreness 10, energy 1. The **Readiness** card shows **0 / Low** and a red **Critical** alert appears at the top. Update the check-in to sleep 8, soreness 1, energy 10: readiness becomes 100 / High and the alert disappears.
4. Log a **session** (practice, 60 minutes, effort 7). **Weekly load** updates to 420 and the **Trends** bar for this week grows.
5. Click **Edit** on the session and change the effort, or **Delete** it. Weekly load and the chart update immediately. Past check-ins can be edited or deleted from **Past check-ins**.
6. Try invalid input (effort 11, duration 0, sleep 30). A validation error is shown and nothing is saved.
7. **Coach:** in a private window, register a second account with the **coach** role. Enter the athlete's email under **Request athlete access** and send. (The response is the same for unknown emails, by design.)
8. Back in the athlete window, refresh. Under **Coach access**, click **Approve**.
9. In the coach window, refresh. The athlete now appears with weekly load, readiness, and alerts. There are no edit or delete controls for the athlete's data.
10. In the athlete window, click **Revoke access**. Refresh the coach window: the athlete is gone.
11. Log out and open the dashboard URL directly: you are redirected to the login page.

## Screenshots

| Login | Dashboard | Validation |
| :--- | :--- | :--- |
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Validation error](docs/screenshots/validation-error.png) |

## Tech Stack

- **Frontend:** React (Vite), React Router, plain SVG charts (no chart library)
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

The API runs at http://localhost:5001. Leave `DATABASE_URL` empty to use a local SQLite file (`server/ember.sqlite`, git-ignored). Tables are created automatically on startup.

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

All routes are under `/api`. Protected routes need an `Authorization: Bearer <token>` header. "Athlete" routes require the athlete role and only read or write the logged-in athlete's own rows. "Coach" routes require the coach role.

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/health` | public | Health check, returns `{"status":"ok"}` |
| POST | `/auth/register` | public | Create an account (name, email, password min 8, role athlete/coach). 409 on duplicate email |
| POST | `/auth/login` | public | Returns a JWT. 401 `Invalid email or password` on failure |
| GET | `/auth/me` | any user | Returns the current user |
| POST | `/sessions` | athlete | Log a session (type, durationMinutes 1-600, effort 1-10) |
| GET | `/sessions` | athlete | List the athlete's sessions |
| PUT | `/sessions/:id` | athlete | Edit type, duration, and effort of an own session. 404 if not found or not yours |
| DELETE | `/sessions/:id` | athlete | Delete an own session. 404 if not found or not yours |
| POST | `/checkins` | athlete | Create or update the check-in for a date (sleepHours 0-24, soreness 1-10, energy 1-10). Response includes `updated: true/false` |
| GET | `/checkins` | athlete | Last 30 check-ins |
| DELETE | `/checkins/:id` | athlete | Delete an own check-in. 404 if not found or not yours |
| GET | `/load/weekly?today=YYYY-MM-DD&tzOffset=minutes` | athlete | `thisWeek`, `lastWeek`, `thisWeekStart`, `lastWeekStart` |
| GET | `/load/history?weeks=4&today=YYYY-MM-DD&tzOffset=minutes` | athlete | Weekly totals for the last 1-12 weeks, oldest first |
| GET | `/readiness` | athlete | `latest` readiness entry and up to 14 days of `history` |
| GET | `/alerts` | athlete | Active alerts, most severe first |
| GET | `/access` | athlete | Pending coach requests and approved coaches |
| POST | `/access/:id/approve` | athlete | Approve a pending request addressed to you |
| DELETE | `/access/:id` | athlete | Deny a pending request or revoke an approved coach |
| POST | `/coach/requests` | coach | Request access to an athlete by email. Same response whether or not the email exists |
| GET | `/coach/requests` | coach | This coach's pending and approved requests |
| DELETE | `/coach/requests/:id` | coach | Cancel a request or stop following an athlete |
| GET | `/coach/athletes` | coach | Read-only summaries of athletes who approved this coach |

Error responses are JSON in the form `{ "error": "message" }`. Status codes: 400 invalid input, 401 missing or invalid token, 403 wrong role, 404 not found (also used when an entry belongs to someone else, so existence is never revealed), 409 duplicate email, 500 server error.

## Architecture

```
React client  ->  Express REST API  ->  Sequelize ORM  ->  SQLite (dev/test) / PostgreSQL (prod)
```

```
server/src
  config/       database connection (DATABASE_URL -> Postgres, else SQLite)
  models/       User, Session, CheckIn, Alert, AccessGrant and their associations
  routes/       auth, sessions, checkins, load, readiness, alerts, access, coach (HTTP layer)
  middleware/   requireAuth (JWT) and requireRole (authorization)
  services/     business logic: validation, load strategies, weekly load and history,
                readiness, alert rules, alert service, coach summary, id parsing
  events/       eventBus (Observer pattern) and alertListeners (subscriptions)
  app.js        Express app, CORS, route mounting, event subscriptions (exported for tests)
  index.js      database sync and server startup
server/tests    Jest + Supertest unit and API tests
client/src
  services/     api.js: the only place the client calls fetch
  context/      AuthContext (login, register, logout, session restore)
  components/   forms, lists, charts, alerts banner, readiness card, access panel, coach dashboard
  pages/        Login, Register, Dashboard (shows the athlete or coach view by role)
  utils/        date helpers (local date for week boundaries)
```

**Separation of concerns:** models hold data, services hold business rules (pure functions where possible), routes handle HTTP only, and the React client talks to the API only through `services/api.js`. `app.js` is separate from `index.js` so tests can import the app without opening a port.

**Data model:** a `User` (athlete or coach) has many `Session`s, `CheckIn`s (unique per user and date), and `Alert`s (unique per user and type). An `AccessGrant` links one coach to one athlete (unique pair) with status `pending` or `approved`.

**Security decisions:**

- Passwords are hashed with bcryptjs and never returned (`toSafeJSON` strips the hash).
- Every data route requires a valid JWT, and each route checks the role.
- Queries always filter by the logged-in user's id, so one athlete can never read or change another athlete's data. Another user's entry returns 404, the same as a missing one.
- Coaches never touch athlete routes (they get 403). They read data only through `/api/coach/*`, which checks for an approved grant on every request, so revoking access takes effect immediately.
- Coach access requests give the same response for unknown emails, so coaches cannot discover which emails are registered.
- Login returns the same message for a wrong email or a wrong password.
- CORS only allows localhost during development and the configured `CLIENT_URL` in production.

**Timezones:** the client sends its local date and timezone offset so weekly load and charts match the athlete's calendar. Alerts and the coach dashboard are computed on the server in UTC (see Known Limitations).

## Design Patterns

### 1. Strategy: weekly load calculation

- **Where:** `server/src/services/loadStrategies.js` and `server/src/services/weeklyLoad.js`
- **How:** `LoadStrategy` defines `calculate(session)`. `DurationEffortStrategy` implements load as duration x effort. `calculateWeeklyLoad` and `calculateLoadHistory` accept any strategy as an argument.
- **Why:** how "training load" is measured is the part of the domain most likely to change (for example session-RPE variants, or weighting by session type). With Strategy, a new formula is a new class, and the weekly aggregation, routes, charts, and UI stay untouched. Tests also use a stub strategy to exercise the aggregation in isolation.

### 2. Observer: overload and recovery alerts

- **Where:** `server/src/events/eventBus.js` (the event bus), `server/src/events/alertListeners.js` (subscriptions), `server/src/services/alertService.js` (the subscriber's work), registered in `server/src/app.js`.
- **How:** the session and check-in routes publish events (`session.saved`, `session.deleted`, `checkin.saved`, `checkin.deleted`) after changing data. The alert listeners subscribe to those events and call `AlertService`, which re-evaluates the athlete's alerts with the pure rules in `alertRules.js` and stores the result.
- **Why:** the routes should not know how alerts work. Publishing an event keeps them decoupled: the alert rules can change, and new reactions (for example notifying a coach) can be added as new subscribers without editing the routes. It also keeps each piece small and independently testable.
- **Why a small custom bus instead of Node's `EventEmitter`:** `publish` waits for every subscriber to finish, so tests and API responses are deterministic (an alert is already saved when the next request arrives), and a failing subscriber is logged instead of crashing the request that triggered it.

## Testing

```sh
cd server
npm test                 # run all tests
npm run test:coverage    # with a coverage report
```

**224 tests in 17 suites, about 92% statement coverage.**

| Area | Suites | What is covered |
| :--- | :--- | :--- |
| Unit: business logic | `sessionValidation`, `checkinValidation`, `readiness`, `alertRules`, `parseId`, `loadHistory`, `eventBus` | Validation limits and error messages, readiness weights and levels, every alert rule and threshold, id parsing edge cases, week boundaries and timezones, publish/subscribe behavior including failing subscribers |
| Integration: API (Supertest, in-memory SQLite) | `auth.api`, `sessions.api`, `checkins.api`, `load.api`, `readiness.api`, `loadHistory.api`, `sessions.edit-delete.api`, `checkins.delete.api`, `alerts.api`, `coachAccess.api` | Register and login, token and role checks, create/edit/delete flows, weekly load updating after edits, alerts raised and cleared by events, and coach access (request, approve, deny, revoke) |
| Error handling | in all of the above | Invalid inputs (400), missing or bad tokens (401), wrong role (403), missing or other users' entries (404), duplicate email (409) |
| Data isolation and privacy | `*.api`, `coachAccess.api` | Athletes only see their own data; coaches only see athletes who approved them; revoked access stops immediately; coaches are blocked from all athlete routes |

**How the test environment works:** `server/jest.config.js` loads `server/tests/setup.js` before every test file. That file sets `NODE_ENV=test`, `JWT_SECRET=test-secret`, and an empty `DATABASE_URL`, so tests always use an in-memory SQLite database and never depend on a local `.env`. This is what makes the suite behave identically on a laptop and on the GitHub Actions runner.

**Reading a failure:** Jest prints the test name, the `Expected` and `Received` values, and the line in the test file. For API tests, check the status code first: a `401` where you expected something else usually means authentication setup is wrong, not the route under test.

## CI/CD and Deployment

### Continuous integration (GitHub Actions)

Workflow: `.github/workflows/ci.yml`. It runs on every pull request and on every push to `main`, with two jobs:

| Job | Steps | What it protects |
| :--- | :--- | :--- |
| `test` | `npm ci`, `npm test` in `server/` (Node 20) | Business logic, API behavior, authorization, and data isolation |
| `client-build` | `npm ci`, `npm run build` in `client/` (Node 20) | The React app compiles and bundles; catches import and syntax errors before deployment |

**How it improves the workflow:** every change goes through a pull request and must pass both jobs before merging, so broken code is caught in review instead of in production. `npm ci` also verifies that each `package-lock.json` installs cleanly from scratch, and the npm cache keeps runs fast.

### Continuous deployment

Both hosts deploy automatically from `main` through their GitHub integrations. No manual deploy step is needed.

| Part | Host | Config | Trigger |
| :--- | :--- | :--- | :--- |
| Client | Vercel (root directory `client`) | `client/vercel.json` rewrites all routes to `index.html` so refreshes work | Push to `main` |
| API | Render web service (root directory `server`, build `npm install`, start `npm start`) | `render.yaml` blueprint plus Render PostgreSQL `ember-db` | Push to `main` |

**Production environment variables**

- **Render:** `NODE_ENV=production`, `DATABASE_URL` (from Render PostgreSQL), `JWT_SECRET` (a separate random value from local), `CLIENT_URL=https://client-five-omega-92.vercel.app` (no trailing slash).
- **Vercel:** `VITE_API_URL=https://ember-athlete-tracker.onrender.com/api`.

**Release flow:** feature branch, pull request, CI passes, merge to `main`, Vercel and Render redeploy. Deployments run in parallel with CI rather than waiting for it, so a branch is only merged once its CI checks are green.

**Monitoring and error handling:**

- `GET /api/health` is the uptime check.
- Render shows API logs and deploy history; Vercel shows build logs and deployment history.
- Route handlers catch errors, log them on the server (`console.error`), and return a generic `{ "error": "Server error" }` without leaking internals.
- A failing event subscriber is logged and never breaks the request that triggered it.
- The client shows readable messages for validation errors and when the API cannot be reached.

## Troubleshooting and Debugging

### Common problems

| Problem | Fix |
| :--- | :--- |
| "Cannot reach the server" locally | Start the API (`cd server && npm run dev`) and check that `VITE_API_URL` points to the right port |
| `EADDRINUSE` when starting the API | An old API process is still running. Close that terminal tab or stop the process, then restart |
| Nothing responds on port 5000 (macOS) | AirPlay Receiver uses it; Ember uses 5001 |
| CORS error on the live site | Set Render's `CLIENT_URL` exactly to the Vercel URL (no trailing slash) |
| Live site calls `localhost` | `VITE_API_URL` was missing or misspelled at build time. Fix it in Vercel and redeploy |
| Live site slow on first load | The Render free tier is waking up; wait about a minute and retry |
| Vite starts on port 5174 | An old Vite process is still running; stop it. The API allows any localhost port in development |
| Refresh gives a 404 on Vercel | Make sure `client/vercel.json` is present |
| Coach cannot see an athlete | The athlete must approve the request first; check **Coach access** on the athlete's dashboard |
| Alert did not appear | Alerts update when a session or check-in is saved or deleted. Load spikes need training in the previous week to compare against |
| Commands fail with "no such file" | You are in the wrong folder. API commands run in `server/`, client commands in `client/` |

### Debugging workflow

1. **Reproduce.** Check whether it fails locally, on the live site, or only in CI.
2. **Find the layer.** Open the browser DevTools Network tab: a failed request points to the API, a request to the wrong URL points to `VITE_API_URL`. Check the status code (400 validation, 401 auth, 403 role, 404 not found or not yours, 409 duplicate, 500 server).
3. **Read the logs.** Locally, read the API terminal. In production, read the Render logs.
4. **Isolate with a test.** Write a failing Jest test that captures the bug, fix the code, and keep the test as a regression guard.
5. **Check CI.** In the pull request, open the failed job and its failing step, and read the first error in the log (not just the last line).

### Case study: CI failed while tests passed locally

- **Symptom:** the GitHub Actions run on `main` failed at `npm test` with 17 tests returning `401` instead of the expected status.
- **Diagnosis:** the same failures appeared locally after temporarily moving `server/.env` away. The tests relied on `JWT_SECRET` from a local `.env`, which does not exist on the CI runner. The Jest setup file that should have provided it had never been created.
- **Fix:** added `server/jest.config.js` and `server/tests/setup.js` so tests set their own `NODE_ENV`, `JWT_SECRET`, and `DATABASE_URL`.
- **Lesson:** a test suite must not depend on developer-machine state. To check, hide your `.env` and run `npm test`.

## Known Limitations

- The free-tier API sleeps after inactivity (first request takes about a minute).
- No password reset or email verification.
- Sessions are logged at the current time (no backdating); only a session's type, duration, and effort can be edited.
- Alerts and the coach dashboard use UTC dates, so near midnight they can differ slightly from the athlete's local week.
- Alerts are shown in the app only (no email or push notifications).
- Denying or revoking coach access deletes the grant; a coach can send a new request later.
- The coach dashboard shows summaries only (no per-session detail).
- Charts show a fixed range (last 4 weeks of load, most recent check-ins).
- Weeks run Monday to Sunday and are not configurable.
- Deployments are triggered by pushes to `main` and do not wait for CI; the pull request workflow is what keeps `main` healthy.

## Future Work

- AI-based overload and injury-risk prediction
- Wearable integration
- Notifications for alerts and coach requests
- Per-athlete timezone for alerts and coach summaries
- Gate deployments on passing CI