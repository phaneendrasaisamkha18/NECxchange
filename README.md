# NECxchange — Verified Campus Academic Gear Exchange & Safety Portal

Peer-to-peer academic gear exchange and anti-ragging governance platform eliminating equipment waste and student shortages across **Narayana Engineering College (NEC), Nellore** (`PromptWars x Narayana! 2026` · `Theme 12: Open Innovation`).

- **Live Deployment:** https://necxchange.vercel.app
- **Documentation:** [Architecture](docs/ARCHITECTURE.md) | [API Reference](docs/API.md) | [Security Controls](docs/SECURITY.md) | [Testing & Benchmarks](docs/TESTING.md) | [Audit Remediation](docs/AUDIT.md) | [Decisions Log](docs/DECISIONS.md) | [Requirements Traceability](docs/TRACEABILITY.md)

## Chosen Vertical

Across NEC Nellore's **7 academic departments** (`CSE`, `ECE`, `EEE`, `AI`, `AIML`, `Civil`, `Mechanical`), `2nd`–`4th` year students accumulate working lab and drawing gear—mini-drafters, cotton lab aprons, exam-approved scientific calculators, and engineering textbooks—that sit unused after coursework finishes, while incoming `1st`-year and junior students struggle with high semester-start costs and local stock shortages.

Generic classifieds and ad-hoc chat groups break down on campus for three structural reasons:

- **Zero Institutional Accountability:** Anonymous off-campus listings invite bait-and-switch pricing, no-shows, and unverified student identities.
- **No Anti-Ragging or Portal Controls:** Off-platform handovers expose juniors to off-campus meet-up pressure without faculty audit trails or gender-isolated portals.
- **Lost Institutional Reuse Visibility:** Colleges have no measurable tracking of zero-rupee senior donations (`₹0`), branch-level shortages, or total rupee savings retained within campus.

## Approach and Logic

NECxchange shares one deterministic rule engine (`@necxchange/shared`) across a hardened Express API (`@necxchange/backend`) and a React 18 SPA (`@necxchange/frontend`) with automatic `localStorage` fallback when deployed as a static frontend.

### System Architecture

```mermaid
flowchart TB
  UI["React 18 + Vite + Tailwind SPA (360px-1440px, WCAG 2.1 AA)"]
  Adapter["Dual-Mode Service Facade (frontend/src/services/index.js)"]
  Fallback["Offline localStorage Engine (frontend/src/services/local/)"]
  Shared["Shared Pure Domain Engine & Zod Schemas (@necxchange/shared)"]
  API["Node.js + Express REST API (Helmet, CORS, JWT, Rate Limiters)"]
  Cache["Bounded LRU + TTL Cache & O(1) Map/Set Indexes"]
  Sweeper["Binary Min-Heap Expiry Sweeper (48h Lock / 10m OTP)"]
  Store["Serialized Write Mutex + Atomic JSON Persistence"]

  UI --> Adapter
  Adapter -- "Probes /api/health (VITE_API_BASE_URL)" --> API
  Adapter -- "Seamless offline fallback" --> Fallback
  Fallback --> Shared
  API --> Shared
  API --> Cache
  Cache --> Store
  API --> Sweeper
  Sweeper --> Store
```

### Feature-to-Problem Traceability Matrix

| Feature                                     | Academic Waste / Shortage Problem Solved                                                                                                                                                                                                                                                       | Implementation                                                                                                                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unrestricted Free-Text Item Listing**     | Lets `2nd`–`4th` year seniors list any campus equipment without restrictive dropdown friction; `inferCategoryTag` derives `drafter`, `lab apron`, `scientific calculator`, `books`, or `other` automatically from title/description for search & KPIs.                                         | [category.js](shared/src/rules/category.js), [SellScreen.jsx](frontend/src/ui/screens/SellScreen.jsx), [listingService.js](backend/src/services/listingService.js)           |
| **`₹0` Donation Box vs. Fair Resale**       | Prioritizes zero-cost senior gear transfers (`mode: 'Donate'`, `price: 0`) while capping structured affordable student resale clearly under retail cost.                                                                                                                                       | [advisor.js](shared/src/rules/advisor.js), [BrowseScreen.jsx](frontend/src/ui/screens/BrowseScreen.jsx)                                                                      |
| **Campus Gear Advisor & Pass-It-On Nudges** | Aggregates live open stock vs. FIFO queue demand per branch/semester, ranks `₹0` donations before lowest resale, and prompts graduating students/past recipients to pass gear onward.                                                                                                          | [advisor.js](shared/src/rules/advisor.js), [advisorService.js](backend/src/services/advisorService.js), [AssistantScreen.jsx](frontend/src/ui/screens/AssistantScreen.jsx)   |
| **`/hub` Campus Reuse Impact KPIs**         | Quantifies circular reuse via exact formulas: `totalReused = itemsSold + itemsDonated`; `estimatedMoneySaved = sum(max(0, baseRetail - paidPrice))` over completed listings (`baseRetail = originalPrice > 0 ? originalPrice : categoryBaseline`); `reusedByCategory` across all 5 categories. | [impact.js](shared/src/rules/impact.js), [reportQueries.js](backend/src/services/reportQueries.js), [HubScreen.jsx](frontend/src/ui/screens/HubScreen.jsx)                   |
| **Male / Female Portal Isolation**          | Enforces strict server and client repository segregation (`viewer.gender === listing.sellerGender`) and masks contact/room/OTP fields until lock `#1`.                                                                                                                                         | [constants.js](shared/src/constants.js), [listingProjections.js](backend/src/services/listingProjections.js)                                                                 |
| **Faculty Anti-Ragging & Safety Portal**    | Captures `High`/`Medium` urgency reason codes, freezes order/queue evidence at report time, requires written faculty resolution/ban notes, and enforces 2-month suspensions on login and active JWTs.                                                                                          | [urgency.js](shared/src/rules/urgency.js), [reportService.js](backend/src/services/reportService.js), [AdminPortalScreen.jsx](frontend/src/ui/screens/AdminPortalScreen.jsx) |

## How the Solution Works

### End-to-End Handover & Safety Workflow

```mermaid
flowchart TD
  Start["NEC Roster-Verified Sign-Up (Reg'd ID locks Gender, Year, Branch)"] --> Sell["Senior Lists Gear (2nd-4th Year, Hall Ticket Lock, Free-Text Auto-Tag)"]
  Sell --> Queue["Student Joins FIFO Queue (Max 2 Active Requests, Gender Isolated)"]
  Queue --> Lock["Seller Accepts #1 -> Fixed/Locked (Meet-up Spot & Contact Revealed)"]
  Lock --> Timeout{"No Handover in 48h?"}
  Timeout -- "Yes (No Buyer Penalty)" --> PromoteTimeout["Auto-Release Lock -> Promote #2 + Audit Log"]
  Timeout -- "No" --> Inspect["Dual 3-Point Inspection (Matches Photo, Working, No Damage)"]
  Lock --> Help["Need Help Button"]
  Help --> CaseFile["Open High-Urgency Faculty Case File (Frozen Evidence Snapshot)"]
  CaseFile --> FacultyAction["Mandatory Written Note -> Resolve or 2-Month Suspension"]
  Inspect --> OTP["Seller Sends 4-Digit OTP (10-Min TTL, Visible Only to Buyer #1)"]
  OTP --> Verify{"Seller Submits OTP"}
  Verify -- "Match (Timing-Safe)" --> Done["Marked Sold / Donated -> Updates /hub Impact Savings"]
  Verify -- "3 Wrong Attempts" --> Strike["7-Day Buyer Block + Wrong-OTP Flag -> Promote #2"]
```

### Monorepo Layout

```text
NECxchange/
├── shared/          # @necxchange/shared: domain constants, Zod schemas, pure rules, shared seed builders
├── backend/         # @necxchange/backend: Express REST API, O(1) Map indexes, Min-Heap sweeper, LRU+TTL cache
├── frontend/        # @necxchange/frontend: React 18 + Vite + Tailwind SPA with dual API/localStorage adapter
├── e2e/             # Full-stack Playwright E2E, @axe-core/playwright WCAG 2.1 AA, responsive 360px/1440px checks
├── scripts/         # Automated CI/local gates: setup, dev, check-style, check-secrets, check-bundle, bench, verify
└── docs/            # Engineering reference docs (ARCHITECTURE, API, SECURITY, TESTING, DECISIONS, AUDIT, TRACEABILITY) + screenshots/
```

### REST API Surface Summary

Every endpoint returns a normalized `{ ok, data, error }` JSON envelope; full request/response contracts live in [docs/API.md](docs/API.md).

| Domain                           | Endpoints                                                                                                                                                                                                                                                                                                                                | Auth & Guardrails                                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Health, Config & Telemetry**   | `GET /api/health`, `GET /api/ready`, `GET /api/config/public`                                                                                                                                                                                                                                                                            | Public readiness, LRU cache metrics & non-secret `demoData` flags                                                                         |
| **Auth, Roster & Reset**         | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/demo-users`, `POST /api/auth/demo-switch`, `GET /api/auth/roster/:regId`, `GET/POST /api/auth/roster`, `POST /api/auth/reset/{request,verify,complete}`, `POST /api/admin/{unlock,lock}`                                    | Salted `scrypt`, `timingSafeEqual`, `authLimiter`, `otpLimiter`, `requireAdmin` for CSV upload; demo endpoints return `404` in production |
| **Listings, Queues & OTP**       | `GET/POST /api/listings`, `GET /api/listings/:id`, `GET /api/history`, `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/listings/:id/request`, `POST /api/listings/:id/requests/:reqId/{cancel,accept,reject-noshow}`, `POST /api/listings/:id/inspection`, `POST /api/listings/:id/otp/{send,verify}`           | Gender portal check, permanent Hall Ticket lock, Browse active-only default, buyer-only inspection gate (`409` pending)                   |
| **Governance, Impact & Advisor** | `POST /api/reports`, `POST /api/reports/need-help`, `GET /api/stats`, `GET /api/advisor`, `POST /api/advisor/query`, `GET /api/admin/{reports,flags,audit}`, `GET /api/admin/cases/:reportId`, `POST /api/admin/cases/:reportId/resolve`, `POST /api/admin/users/:userId/suspend`, `POST /api/admin/sweep-locks`, `POST /api/demo/reset` | Evidence snapshotting, mandatory non-empty faculty notes, 2-month account & JWT revocation; server defaults branch/year on `/advisor`     |

### Security & Performance Engineering

- **OWASP Top 10 Hardening ([docs/SECURITY.md](docs/SECURITY.md)):** Salted `scrypt` passkey hashing (`crypto.scryptSync` + `crypto.timingSafeEqual`), distinct HS256 student (`8h`) and faculty (`4h`) JWTs verified by `requireAuth`/`requireAdmin`, fail-fast production secret/PIN/CORS validation in [env.js](backend/src/config/env.js), strict Zod schemas, `sanitize-html` stripping, Helmet headers, strict CORS allowlists, tiered `express-rate-limit` (`HTTP 429` verified), ESLint `security/*` + `no-unsanitized`, zero tracked secrets (`check:secrets`), and `0` High/Critical production vulnerabilities (`npm audit`).
- **$O(1)$ Indexing, Caching & Bundle Budgets ([docs/TESTING.md](docs/TESTING.md)):** Secondary `Map`/`Set` indexes (`indexes.js`), bounded tag-invalidated LRU+TTL read cache (`lruTtlCache.js`), binary Min-Heap `O(log n)` lock/OTP expiry sweeper (`expirySweeper.js`), self-hosted `@fontsource` Plus Jakarta Sans + Inter typography, and route code-splitting produce a **`133.61 KB` gzip** initial JS entry chunk (`44` chunks total) and **`3.19 ms` p95** browse latency / **`0.17 ms`** sweep latency at `10,000` listings and `5,000` students (`npm run bench`).

### Quickstart, Environment Variables & Verification Gate

- **Prerequisites:** Node.js `>= 20` (`.nvmrc` pinned to `24`) and npm `>= 10`.

```bash
npm install
npm run setup        # Creates safe default backend/.env and frontend/.env if absent
npm run dev          # Starts Express API (:4000) + Vite SPA (:5173) concurrently
```

| Variable                                           | Workspace  | Purpose & Safe Behavior                                                                                                |
| -------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| `PORT` / `ALLOWED_ORIGINS` / `CORS_ORIGIN`         | `backend`  | API listen port (default `4000`, bound to `0.0.0.0`) and allowed frontend origins (`*` blocked in production)          |
| `MONGODB_URI` / `MONGODB_DB_NAME`                  | `backend`  | Optional MongoDB Atlas / local URI (defaults DB name to URI path or `necxchange`); omit to use atomic JSON fallback    |
| `JWT_SECRET` / `ADMIN_PIN`                         | `backend`  | Signing key (`>= 32` chars) & Faculty PIN; production boot fails if weak default PIN or placeholder secret is used     |
| `DATA_DIR` / `LOG_DIR`                             | `backend`  | Atomic JSON state directory (`:memory:` in tests) and structured rotating log folder                                   |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` | `backend`  | Express rate-limiter window (`900000` ms) and request ceiling (`300`)                                                  |
| `VITE_API_BASE_URL`                                | `frontend` | Express API base URL (`http://localhost:4000/api`); leave unset on Vercel for automatic standalone `localStorage` mode |

- **Verification Commands:** Run `npm run verify` to execute all release gates sequentially (`format:check`, `lint`, `check:style`, `quality:cycles`, `quality:unused`, `check:secrets`, `build`, `check:bundle`, `test:coverage`, `audit`, `test:e2e`), plus `npm run bench` for 10k-scale latency validation (`70/70` Vitest tests across `14` files, `6/6` Playwright E2E + CSP/font specs, and `0` `@axe-core/playwright` WCAG 2.1 AA violations at `360px` & `1440px`).
- **Credentials & Modes:** Live production runs with `SEED_DEMO_DATA=false` and `DEMO_MODE=false` (sample quick-switchers disabled with `404` on demo routes); faculty admins unlock `/admin` using the `FACULTY_PIN` / `ADMIN_PIN` secret configured in the deployment environment. Local development/sample mode exposes local sample student accounts on `localStorage` or local test DB using passkey `nec123`.

### Deployment Model & Zero-Guesswork Live Setup

- **Standalone Static Mode on Vercel ([vercel.json](vercel.json)):** Deploys `frontend/dist` with catch-all SPA routing (`/(.*) -> /index.html`). When `VITE_API_BASE_URL` is omitted, requests automatically use the browser-local `localStorage` fallback engine (`frontend/src/services/local/`).
- **1. MongoDB Atlas Setup (Permanent Multi-User Storage):**
  1. Create a free **M0** cluster in MongoDB Atlas and add a database user (save the username and password).
  2. Under **Security -> Network Access**, allow `0.0.0.0/0` so Render backend instances can connect.
  3. Copy the Node.js SRV driver string and append `/necxchange` before the query parameters: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/necxchange?retryWrites=true&w=majority`.
- **2. Render Blueprint Deployment ([render.yaml](render.yaml)):**
  1. On Render, click **New -> Blueprint** and select `phaneendrasaisamkha18/NECxchange`. Render auto-detects `necxchange-api` (`rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`) and generates `JWT_SECRET` and `ADMIN_PIN` automatically.
  2. When prompted for `MONGODB_URI` (`sync: false`), paste your Atlas connection string and deploy (leave it blank only if testing temporary container-local JSON fallback).
  3. Open `https://<your-render-service>.onrender.com/api/health` and confirm `"status":"ok"` with `"storage":"mongodb"`.
- **3. Connect `VITE_API_BASE_URL` on Vercel:**
  1. Open Vercel Project Settings -> **Environment Variables** for `necxchange`.
  2. Add `VITE_API_BASE_URL` set to your Render URL (`https://<your-render-service>.onrender.com`; `/api` is appended automatically if omitted) across Production and Preview environments.
  3. Trigger a Vercel **Redeploy** so `https://necxchange.vercel.app` routes live requests to MongoDB via Render.

## Assumptions Made

- **Institutional Roster Ownership:** Faculty administrators control portal onboarding by maintaining and uploading the official NEC student CSV (`Reg'd ID, Gender, Year, Branch`); students outside the active roster cannot register.
- **Role & Eligibility Boundaries:** Only `2nd`, `3rd`, and `4th` year students may publish listings (locking one permanent Hall Ticket per seller account), while `1st`–`4th` year verified students may queue up to `2` active requests inside their matching gender portal (`Male` or `Female`).
- **Campus-Only Daytime Meet-Ups:** Physical gear inspection and 4-digit OTP exchange are restricted to 4 NEC campus zones (`A-Block`, `B-Block`, `Canteen`, `Library`) and daytime class-break slots between `09:30 AM` and `05:00 PM`.
- **Governance & Timeout Windows:** Locked `#1` buyer reservations expire automatically after `48` hours (`LOCK_TIMEOUT_HOURS`), verification OTPs remain valid for `10` minutes (`OTP_EXPIRY_MS`), `3` wrong OTP entries apply a `7`-day request block (`REQUEST_BLOCK_DAYS`), and confirmed misconduct enforces a `2`-month account suspension (`SUSPENSION_MONTHS`).
- **Persistence Scope:** The single-node repository serializes mutations via an in-process async write mutex and atomic temp-file renames (`store.js`); horizontal multi-instance scaling assumes swapping `repository.js` onto a shared transactional database such as PostgreSQL.
