# Gas Station API

REST API behind the Gas Station Portal desktop app (shifts, cash management, stock/dip readings). Built with Express 4 + TypeScript (strict) + PostgreSQL (`pg`, plain SQL, no ORM) + Zod, run with `tsx`, tested with Jest. Solo-developer project.

Reference material (specs, sketches, sample PDFs/spreadsheets) lives one level up in `../`. Read it when a task touches business rules. The frontend is `../gas-station-portal`; keep contracts in sync with it (see "API contract").

## Commands

- `npm run dev` — run with watch (`tsx watch src/server.ts`)
- `npm run seed:admin` — create the demo administrator (`DEMO_ADMIN_USER_ID`/`DEMO_ADMIN_PASSWORD`, not in production)
- `npm run create:admin` — create the first administrator of a database (`FIRST_ADMIN_USER_ID`/`FIRST_ADMIN_PASSWORD`, any environment; runs from `dist/`, so build first)
- `npm run type-check` — must pass before finishing a task
- `npm run lint` / `npm run lint:fix` — ESLint
- `npm run format` / `npm run format:check` — Prettier
- `npm test` — Jest unit tests (`test:watch`, `test:coverage` also exist)
- `npm run build` — clean + compile to `dist/`, then `scripts/resolveAliases.js` turns `@/` imports into relative ones; `npm start` runs it

Always run `type-check`, `lint` and `test` after changes. Don't claim an endpoint works unless it was run against a real database (`npm run dev`) or says it was only unit-tested.

## Structure

Layered, one file per feature in each layer (`shift.routes.ts`, `shift.controller.ts`, …):

```
src/
  server.ts        # entry: listen, DB connect, graceful shutdown
  app.ts           # middleware stack + router mounted at /api/<API_VERSION>
  config/          # env.ts (validated env), database.ts (pg Pool)
  routes/          # URL → controller wiring only; registered in routes/index.ts
  controllers/     # parse + validate input, call a service, shape the response
  schemas/         # Zod schemas for request params/query/body
  services/        # business logic and all SQL
  types/           # interfaces/type aliases per feature (+ DB row shapes)
  constants/       # enums and constants (e.g. role.constants.ts)
  db/              # initSchema.ts + schema/ (table SQL, indexes, seeds)
  middlewares/     # error + not-found handlers
  utils/           # httpError, validationError, logger
tests/unit/        # mirrors src/ (controllers/, services/)
postman/           # Postman collections/environments
```

- Controllers never touch `pool`; services never touch `req`/`res`. SQL lives only in services.
- One service file per table (`shift.service.ts` for `shift`, `payouts.service.ts` for `payouts`). Everything about a table lives there, including queries that aggregate or report on it; don't add a separate service for a feature that reads from an existing table's service.
- Import with the `@/` alias (maps to `src/`), never deep relative paths across layers.
- Adding an endpoint: schema → service → controller → route (→ register the router in `routes/index.ts` if it is a new feature) → types → tests → Postman collection when the feature has one.
- Order routes so fixed paths (`/current`, `/cashier`) come before `/:id`.

## Environment

- `src/config/env.ts` loads `.env.<NODE_ENV>` then `.env`, and validates with Zod. Add every new variable to the schema there **and** to `.env.example` (placeholders only, never real values).
- `.env*` files are gitignored except `.env.example`. Secrets (`DATABASE_URL`, `JWT_SECRET`) never go in the repo or logs.
- Read configuration through `env`, not `process.env` (the existing exceptions are the `NODE_ENV` checks in `app.ts`, `database.ts` and the error middleware).

## API contract

- All routes are under `/api/<API_VERSION>` (default `v1`). Resource paths are kebab-case plural nouns (`/shifts`, `/credit-totals`); JSON properties are camelCase.
- Success: `{ status: 'success', data, timestamp }` with `200`, or `201` when a resource is created. Errors: `{ status: 'error', statusCode, message, timestamp }`, produced only by the error middleware.
- Throw errors with `httpError(status, message)` (operational errors reach the client; anything else becomes a generic 500). Use `404` for unknown ids, `409` for state conflicts, `400` for validation. Never leak SQL or stack details to clients.
- Request shapes and response shapes are consumed by the portal. A breaking change (rename, removal, new required field) needs the portal updated in the same piece of work.
- Role codes and other values the frontend relies on are permanent identifiers; don't rename them.
- Offline sync: write routes are mounted with `idempotency` (`Idempotency-Key` header: the first successful answer is stored per user and replayed on retry; a reused key with a different body is 422, a request still running is 503). A shift is started with a device-made `clientId` and optional `startTime`; `POST /shifts/:id/close` takes an optional `endTime`; records on a shift may send `shiftClientId` instead of `shiftId` and an optional `recordedAt`, which lets a late sync reach a shift closed after the record was made. Device times must be at most 5 minutes ahead and 30 days old (`constants/sync.constants.ts`).
- Shifts belong to cashiers only: `POST /shifts` and `POST /shifts/:id/close` are `CASHIER`-only (403 otherwise). `tillNumber` (1..`SHIFT_TILL_COUNT`, default 4, the till the computer is) is required to start one, and the optional `businessDate` (YYYY-MM-DD, default the shop's date at `startTime` in `SHOP_TIME_ZONE`) says which day it belongs to. Once submitted (closed), `PUT /shifts/:id/till` (`{ tillNumber: 1..SHIFT_TILL_COUNT | null }`, `MANAGER`/`SUPERVISOR` only) gives it the till it is reviewed under (`assignedTill`; `tillNumber` stays the computer's). One till per shift, any number of shifts per till; open and approved shifts cannot be changed (409). `GET /tills` lists the shop's tills. `POST /shift-approvals` takes `shiftId`, and `GET ?from=&to=` (business dates) lists them. `slotNumber` is no longer set. Shifts made before tills existed have null till, slot and date.
- Shift roster (`shift_assignment`, `/shift-assignments`): each row puts one cashier on a till and slot of a business date. `GET ?from=&to=` lists assignments (a cashier gets only their own), `GET /cashiers` and `PUT` (`{ date, slotNumber, tillNumber, userId }`, replaces whoever was on that till and slot; `userId: null` clears it; 409 when that cashier is already on another till in the same slot) are `MANAGER`/`SUPERVISOR` only. Signing in does not read the roster; the portal has no screen for it at the moment.
- Tills (`till`, `POST /tills`, `MANAGER`/`SUPERVISOR` only): a computer sends a `deviceId` it made once and is given the lowest free till number (1..`SHIFT_TILL_COUNT`); asking again returns the same number, and 409 means every till is taken. The number is never chosen or changed through the API.
- The supervisor's and manager's day records (`/fuel-deliveries`, `/fuel-dips`, `/lotto-reports`, `/lotto-reconciliations`) belong to a business date, not a shift: the body carries `businessDate` (YYYY-MM-DD) and there is no `shiftId`, `shiftClientId` or `recordedAt`. Each is saved once per business date (a fuel delivery once per date and BOL number); a repeat is `409 Already saved for this day`, which a device counts as sent. `initSchema` converts existing tables in place (`db/schema/businessDate.ts`): old rows take their shift's business date, and a database holding two rows of one table for the same date must be cleaned up first or the unique index will not build. `/fuel` is a cashier record instead, one row per shift like `credit_totals` (`db/schema/fuel.ts` converts a database still on the old business-date shape by dropping those rows, since they cannot be attributed to one shift). `GET /sync/changes` records flags cover the cashier's records: credit totals, daily summary, payouts, fuel.
- Sites and dispatch: `site` rows are stations sharing this one server. `POST /shifts`, `/fuel-dips` and `/fuel-deliveries` take an optional `siteId` (default 1, the first site) and `GET /fuel-variance` takes `?siteId=`. Tills, shift approvals, the roster, lotto and scratch tickets are **not** per site yet. A day has one closing dip per site; `isSpot: true` marks a reading dispatch asked for, which the variance report ignores. Dispatch (`routes/dispatch.routes.ts`, `OWNER`/`MANAGER`/`DISPATCH`): `/sites`, `/drivers`, `/trucks`, `/trailers` (also open to `ADMIN`; switched off with `active`; `ADMIN` alone may `DELETE` a truck or trailer, 409 once a trip names it, and its outages go with it), `/equipment-outages`, `/dispatch-trips` (+ `/:id/status`, `/:id/adjustments`, `/driver-hours`), `/dispatch-forecasts` (ullage and days before runout, `utils/tankForecast.ts`) and `/dip-requests` (also readable by `SUPERVISOR`; open until the site is dipped). A trip is planned whole and cancelled rather than edited; corrections after delivery are append-only rows. Planning is refused (409) when a tank lacks the ullage or equipment is out of rotation. Nothing is sent to drivers yet.
- Onboarding: `ADMIN` accounts add sites with their tanks. `POST /sites` and `PUT /sites/:id` take `tanks` (`{ tankNumber, product, capacityLitres, safeFillLitres?, bufferLitres }`, the whole list; safe fill defaults to 90% of capacity, buffer is the minimum to keep in the tank), 403 for any other role. `GET /sites` returns them. Dispatch forecasts do not use them yet. `ADMIN` cannot be registered through `/auth/register`; only the `seed:admin` and `create:admin` scripts make one.
- Accounts: `POST /auth/register` needs an `ADMIN` bearer token (401 without one, 403 for other roles); there is no self sign-up. On a new development database, run `npm run seed:admin`, log in as that admin and register everyone else. The seed refuses production; there, `npm run create:admin` makes the first admin, and only while the database has none. It does not create tables (`initSchema` is skipped in production), and it runs the built `dist/db/createAdmin.js`, so it needs a build but not the dev dependencies.
- A write whose body names a `userId` must name the signed-in user (`requireOwnUserId`, 403 otherwise): records are attributed to their author, and an offline queue is replayed under the author's own token. The token carries the user's `users.id` as the `uid` claim.
- Sessions: `POST /auth/login` also returns an opaque `refreshToken` (hash stored in `refresh_token`, valid `REFRESH_TOKEN_EXPIRES_DAYS`, default 30). `POST /auth/refresh` spends it and returns a new access token plus the next refresh token (the role is re-read); a spent, revoked or expired token is 401, so a lost response means signing in again. `POST /auth/logout` revokes it. Both are public: the refresh token is the credential.
- `GET /sync/changes?since=<ISO>` returns the shifts that started, ended or received a record after `since`, with which records each has, and a `cursor` to pass next time. The cursor trails the server clock by 30 seconds, so the same shift can come back twice: merge by id. Past 500 shifts `hasMore` is true and the cursor is the last change returned. `db/maintenance.ts` deletes expired idempotency keys and refresh tokens hourly.

## TypeScript

- `strict` stays on, plus `noImplicitReturns`. No `any`; use `unknown` and narrow. No `@ts-ignore` (use `@ts-expect-error` with a reason).
- Explicit return types on exported functions; `interface` for object shapes, `type` for unions and intersections.
- Interfaces and type aliases live in the relevant `src/types/<feature>.types.ts`, never inline in a service, controller or route. DB row shapes (e.g. `ShiftRow`) go there too. Re-export public ones from `src/types/index.ts`.
- Never hard-code a role code string (`'CASHIER'`, …). Use the `UserRole` enum from `src/constants/role.constants.ts`; if a needed enum or constant group doesn't exist yet, create it in `src/constants/` first. Same for other repeated magic values (statuses, limits).
- Use `import type` for type-only imports. Named exports; default export only for the router modules and `app`.

## Database

- PostgreSQL via the shared `pool` from `@/config/database`. Always use parameterized queries (`$1`, `$2`); never build SQL by string-concatenating user input.
- Table/column names are `snake_case`; map rows to camelCase objects in the service (`toShift`-style mappers). Define row types in `types/`.
- Every table has `created_at`, and `updated_at`/`updated_by` where rows can change. Use `TIMESTAMPTZ`; store and return ISO 8601 UTC, convert at the display edge (the portal does this). Be explicit about which time zone "today" means in a query.
- Schema is plain SQL strings in `src/db/schema/*.ts`, registered **in dependency order** in `schema/index.ts` (parents before children, seeds after their table). `initSchema` runs only outside production and is pre-release scaffolding; production needs real migrations before launch. Write new DDL idempotently (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`).
- Enforce invariants in the database too (unique/partial indexes, foreign keys, checks), and handle the violation codes from `constants/database.constants.ts` (e.g. a race on the one-open-shift-per-user index).
- Multi-statement writes go in a transaction (`BEGIN`/`COMMIT`/`ROLLBACK`, release the client in `finally`).

## Domain rules

- Money: integer minor units (cents), never floats, in DB columns and JSON. Format only at the display edge (the portal).
- Fuel volumes: keep units explicit in names (`litres`, `dipMm`); no bare numbers.
- Records that affect cash or stock are append-only or audited; correct via adjustments, not silent edits.
- Closing an already closed shift succeeds (idempotent), so client retries are safe; keep write endpoints retry-safe where practical.
- A shift's business date is not necessarily its calendar date.

## Validation and security

- Validate every input (params, query, body) with a Zod schema in `src/schemas/` and `safeParse` in the controller; on failure `throw validationError(parsed.error)`. Never trust the client, including ids and roles.
- Use `z.coerce` for numeric query/param values; derive types from the schema (`z.infer`) when useful.
- Passwords are hashed with argon2; never log or return hashes, tokens or secrets.
- Tokens are JWTs signed with `JWT_SECRET` (`services/token.service.ts`). Every route except `/health/*` and `/auth/login`, `/auth/refresh` and `/auth/logout` sits behind `requireAuth` (`middlewares/auth.middleware.ts`, bearer token, 401 otherwise), applied where the router is mounted in `routes/index.ts`. A new feature router must be mounted with `requireAuth`. The verified user is in `res.locals.user`. Authentication is enforced; per-role authorization only on some routes, and the portal only hides UI by role, so endpoints that expose or change data should also check the caller's role, and any gap must be called out rather than silently copied.
- `helmet`, `cors` (origin from `CORS_ORIGIN`) and JSON body limits are set in `app.ts`; don't loosen them casually.
- Log with `utils/logger` (no `console.log`), with structured metadata, and never log request bodies containing credentials.

## Testing

- Jest + ts-jest, files under `tests/unit/**/*.test.ts`, mirroring `src/` (`tests/unit/services/shift.service.test.ts`). The `@/` alias works in tests.
- Highest priority: services with business rules and SQL mapping, and validation schemas. Mock only the boundary you don't own, e.g. `jest.mock('@/config/database', () => ({ pool: { query: jest.fn() } }))`; don't mock the code under test.
- Assert behaviour and the shape of the result, plus the important query parameters (e.g. role and date passed to SQL); cover the error paths (404/409/400) as well as the happy path.
- `restoreMocks` and `clearMocks` are on; set mock return values inside each test.
- Coverage thresholds are 70% (`test:coverage`, currently not enforced in CI). Use `supertest` for HTTP-level tests when a route's wiring matters.
- Unit tests don't prove SQL is correct; say so when a query was not run against Postgres.

## Git hooks and commits

Husky runs these automatically; never bypass with `--no-verify`. Fix the cause instead.

- `pre-commit` — `lint-staged` (ESLint `--fix` + Prettier on staged files), then `npm run type-check`.
- `commit-msg` — commitlint enforces Conventional Commits.
- `pre-push` — `npm test` and `npm run build`.

Commit format: `type(scope): subject`

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Scope optional, lowercase, names the feature (`shifts`, `auth`, `payouts`, `db`).
- Subject: imperative mood, lowercase start, no trailing period.
- Breaking changes: `!` after type/scope and a `BREAKING CHANGE:` footer.
- One logical change per commit.

## CI (GitHub Actions)

`.github/workflows/ci.yml` runs on pushes and pull requests to `main` and `dev`: lint + Prettier check, type-check, tests on Node 18/20/22, and a build. All must pass to merge. `release.yml` deploys on `v*.*.*` tags.

## Code style

- Prettier and ESLint are the source of truth (`.prettierrc`: single quotes, semicolons, 100 columns, trailing commas); don't hand-format or debate style.
- File names: `<feature>.<layer>.ts` in camelCase for the feature (`creditTotals.service.ts`, `dailySummaryReport.controller.ts`); constants as `<topic>.constants.ts`, types as `<feature>.types.ts`.
- Comments explain _why_, not what. Delete dead code instead of commenting it out.
- Handle errors explicitly at boundaries (DB, parsing); controllers wrap handlers in `try/catch` and forward to `next(error)`.

## Working agreements for Claude

- Match existing patterns before introducing new ones; ask before adding dependencies or restructuring.
- Make the smallest change that solves the task; no drive-by refactors.
- Don't touch `dist/` or `node_modules/`.
- Commit only when asked.
