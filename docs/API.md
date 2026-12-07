# NECxchange REST API Specification (`docs/API.md`)

All endpoints return a consistent JSON envelope:

```json
{
  "ok": true,
  "data": { ... },
  "error": null
}
```

When validation, authorization, or business rules reject a request, `ok` is `false`, `data` is `null` (or `{ errors }` for field-level validation), and `error` contains a clear human-readable explanation paired with an appropriate HTTP status (`400`, `401`, `403`, `404`, `409`, `429`, or `500`).

---

## 1. Health & Readiness

| Method | Path          | Auth   | Purpose                                                                           |
| ------ | ------------- | ------ | --------------------------------------------------------------------------------- |
| `GET`  | `/api/health` | Public | Returns `{ status: 'ok', version, uptime }` for uptime & offline recovery probes. |
| `GET`  | `/api/ready`  | Public | Returns `{ ready: true, cache }` with live LRU cache hit/miss metrics.            |

---

## 2. Authentication, Roster & Recovery (`backend/src/routes/authRoutes.js`)

| Method | Path                       | Auth / Limiter                          | Description                                                                                                                                                                                   |
| ------ | -------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/auth/signup`         | Public · `authLimiter` · `signUpSchema` | Roster-verified registration (`regId` must exist on college roster; gender, year & branch locked from roster; unique phone & regId; hashes passkey with `scrypt`). Returns `{ user, token }`. |
| `POST` | `/api/auth/login`          | Public · `authLimiter` · `loginSchema`  | Verifies credentials via constant-time `scrypt` / legacy SHA-256 check; rejects active 2-month suspensions with HTTP `403` and expiration timestamp.                                          |
| `GET`  | `/api/auth/me`             | `requireAuth`                           | Returns sanitized profile for current JWT bearer user.                                                                                                                                        |
| `POST` | `/api/auth/logout`         | Public                                  | Ends current client session cleanly.                                                                                                                                                          |
| `GET`  | `/api/auth/demo-users`     | Public                                  | Returns 8 seeded demo students across Male & Female portals with status summary.                                                                                                              |
| `POST` | `/api/auth/demo-switch`    | Public · `demoSwitchSchema`             | Issues signed JWT for selected non-suspended demo student.                                                                                                                                    |
| `GET`  | `/api/auth/roster/:regId`  | Public                                  | Pre-fills locked `gender`, `year`, and `branch` if `regId` exists in roster.                                                                                                                  |
| `GET`  | `/api/auth/roster`         | `requireAdmin`                          | Lists all college roster rows with account registration status.                                                                                                                               |
| `POST` | `/api/auth/roster`         | `requireAdmin` · `rosterCsvSchema`      | Parses & merges CSV (`RegId,Gender,Year,Branch`) into roster and appends `ROSTER_UPLOADED` audit event.                                                                                       |
| `POST` | `/api/auth/reset/request`  | Public · `authLimiter`                  | Issues 4-digit phone recovery OTP cleanly (never returns server secrets on error).                                                                                                            |
| `POST` | `/api/auth/reset/verify`   | Public · `otpLimiter`                   | Confirms 4-digit reset OTP within expiry window.                                                                                                                                              |
| `POST` | `/api/auth/reset/complete` | Public · `otpLimiter`                   | Updates salted `scrypt` password hash cleanly.                                                                                                                                                |
| `POST` | `/api/admin/unlock`        | Public · `authLimiter`                  | Validates `ADMIN_PIN` (constant-time compare) and returns short-lived `adminToken`.                                                                                                           |
| `POST` | `/api/admin/lock`          | Public                                  | Clears admin lock token acknowledgement.                                                                                                                                                      |

---

## 3. Listings, FIFO Queues, Inspection & Handover (`backend/src/routes/listingRoutes.js`)

| Method | Path                                              | Auth / Limiter                                         | Description                                                                                                                                                              |
| ------ | ------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET`  | `/api/listings`                                   | `optionalAuth` · `listingQuerySchema`                  | Returns gender-isolated, privacy-projected listings filtered by `mode`, `branch`, `category`, `search`. Uses LRU+TTL cache.                                              |
| `POST` | `/api/listings`                                   | `requireAuth` · `writeLimiter` · `listingCreateSchema` | Publishes senior (`2nd`–`4th` year) item; enforces matching Reg'd ID + permanent Hall Ticket lock; auto-infers canonical category tag from item text.                    |
| `GET`  | `/api/listings/:id`                               | `optionalAuth`                                         | Returns listing, active FIFO queue, handover timeline audit events, and role-projected contact details (phone/class/spot revealed ONLY to seller or locked buyer `#1`).  |
| `GET`  | `/api/history`                                    | `requireAuth`                                          | Returns caller's active queues, locked meet-ups, posted listings, and completed deals.                                                                                   |
| `GET`  | `/api/notifications`                              | `requireAuth`                                          | Returns caller's notification feed (`FIFO` promotion, OTP, lockout, audit notices).                                                                                      |
| `POST` | `/api/notifications/:id/read`                     | `requireAuth`                                          | Marks single notification read for owning user.                                                                                                                          |
| `POST` | `/api/listings/:id/request`                       | `requireAuth` · `writeLimiter` · `requestItemSchema`   | Joins FIFO queue after checking gender isolation, Reg ID match, max 2 active requests, suspension/7-day block guards.                                                    |
| `POST` | `/api/listings/:id/requests/:reqId/cancel`        | `requireAuth`                                          | Buyer withdraws queue request (releases lock cleanly if `#1` cancels).                                                                                                   |
| `POST` | `/api/listings/:id/requests/:reqId/accept`        | `requireAuth`                                          | Seller locks buyer `#1`, sets `Fixed/Locked`, schedules 48h timeout in Min-Heap sweeper, and exposes contact card to buyer `#1`.                                         |
| `POST` | `/api/listings/:id/requests/:reqId/reject-noshow` | `requireAuth`                                          | Releases lock due to buyer no-show and promotes next waiting buyer.                                                                                                      |
| `POST` | `/api/listings/:id/inspection`                    | `requireAuth` · `inspectionSchema`                     | Records seller or buyer 3-point checklist (`matchesPhoto`, `working`, `noDamage` + server timestamp).                                                                    |
| `POST` | `/api/listings/:id/otp/send`                      | `requireAuth` · `otpLimiter`                           | Seller sends 4-digit handover OTP valid for 10 minutes (`scheduleOtpExpiry`).                                                                                            |
| `POST` | `/api/listings/:id/otp/verify`                    | `requireAuth` · `otpLimiter` · `verifyOtpSchema`       | Requires **both** inspections confirmed; verifies 4-digit OTP. Marks `Sold`/`Donated` on match; 3 wrong strikes trigger 7-day request block + Admin flag + promote `#2`. |

---

## 4. Reports, Faculty Governance, Impact & Advisor (`backend/src/routes/reportRoutes.js`)

| Method | Path                                 | Auth / Limiter                                        | Description                                                                                                                                                   |
| ------ | ------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/reports`                       | `requireAuth` · `writeLimiter` · `submitReportSchema` | Files student conduct/safety report with urgency classification (`High`/`Medium`/`Normal`), urgency reason codes, and frozen listing/order evidence snapshot. |
| `POST` | `/api/reports/need-help`             | `requireAuth` · `writeLimiter` · `needHelpSchema`     | Files immediate `High`-urgency `NEED_HELP_ESCALATION` report from locked meet-up and returns `{ report }` for instant `/admin/cases/:reportId` navigation.    |
| `GET`  | `/api/stats`                         | Public                                                | Returns total reused items, Rs. 0 donations, Estimated Money Saved (`Rs.`), active listings, and category breakdown.                                          |
| `POST` | `/api/advisor/query`                 | `requireAuth` · `assistantQuerySchema`                | Matches branch/semester shortages in caller's gender portal, ranks `Rs. 0` donations first, and attaches pass-it-on nudge.                                    |
| `POST` | `/api/demo/reset`                    | Public (demo helper)                                  | Resets repository state cleanly back to deterministic campus seed data.                                                                                       |
| `GET`  | `/api/admin/reports`                 | `requireAdmin`                                        | Lists all reports sorted by urgency & timestamp.                                                                                                              |
| `GET`  | `/api/admin/cases/:reportId`         | `requireAdmin`                                        | Returns frozen evidence, full order/queue/OTP timeline, urgency reason codes, and target user's prior reports & wrong-OTP flags.                              |
| `POST` | `/api/admin/cases/:reportId/resolve` | `requireAdmin`                                        | Resolves case; rejects empty faculty notes cleanly (Rule 5).                                                                                                  |
| `POST` | `/api/admin/users/:userId/suspend`   | `requireAdmin`                                        | Applies 2-month ban with mandatory faculty note, withdraws open listings/queues, unlocks affected locks, and logs audit event.                                |
| `GET`  | `/api/admin/flags`                   | `requireAdmin`                                        | Lists 3-strike wrong-OTP lockout flags.                                                                                                                       |
| `GET`  | `/api/admin/audit`                   | `requireAdmin`                                        | Lists chronological Governance & Enforcement audit events.                                                                                                    |
| `POST` | `/api/admin/sweep-locks`             | `requireAdmin` · `sweepClockSchema`                   | Executes Min-Heap sweep for locks past 48h (supports `advanceHours` in test/non-production runs).                                                             |
