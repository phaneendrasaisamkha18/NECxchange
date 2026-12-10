# NECxchange Security Hardening (`docs/SECURITY.md`)

All controls below follow OWASP Top 10 principles and are enforced in code, automated API security tests, and repository scanners.

---

## 1. Authentication, Session & Credential Protection

- **Salted Password Hashing (`backend/src/utils/crypto.js`):** New sign-ups and password resets hash student passkeys with `crypto.scryptSync` (`salt:hash`, random 16-byte salt) and verify using `crypto.timingSafeEqual`. Legacy seeded SHA-256 demo accounts remain verifiable without storing plaintext passkeys.
- **Short-Lived Signed JWTs (`backend/src/middleware/auth.js`):**
  - Student tokens (`tokenType: 'student'`) and Faculty Admin tokens (`tokenType: 'admin'`) are signed with HS256 (`JWT_SECRET`) and explicit `8h` / `4h` lifetimes.
  - Admin endpoints enforce `requireAdmin` (`backend/src/middleware/requireAdmin.js`) verifying a valid `adminToken` (`x-admin-token` header) — student tokens cannot invoke `/api/admin/*` or `/api/auth/roster` POST.
  - Suspended students (`suspendedUntil > now`) are blocked on login AND rejected mid-session inside `requireAuth`.
- **Fail-Fast Production Env Safety (`backend/src/config/env.js`):** Refuses startup in `NODE_ENV=production` if `JWT_SECRET` is `< 32` characters or a placeholder, `CORS_ORIGIN === '*'`, or `ADMIN_PIN` uses a weak default PIN.

---

## 2. Access Control, Data Privacy & Gender Portal Isolation (OWASP A01 / A04)

- **Gender Isolation & Authenticated Listing Reads (`backend/src/middleware/auth.js`, `listingService.js`):** Every listing query (`GET /api/listings`, `/api/listings/:id`, `/api/listings/:id/image`) requires a verified student JWT or valid admin token (`createRequireStudentOrAdmin`). Anonymous callers receive `401`, and both backend (`listingService`, `queueService`, `advisorService`) and local fallback (`frontend/src/services/local/`) enforce `viewer.gender === listing.sellerGender`. Browser image views fetch binaries via `Authorization` bearer headers into CSP-safe `blob:` URLs, while `/api/listings/:id/image` serves `Cache-Control: private, no-cache`, strong `ETag`, and `Vary: Authorization`.
- **Pre-Lock Contact Redaction (`backend/src/services/listingProjections.js`):** Seller phone numbers (`sellerPhone`), block/classroom (`sellerBlock`, `sellerClassNo`, `sellerSection`), and `meetUpSpot` / `otpCode` are masked until the caller is the listing seller OR the `#1` buyer actively holding the `Fixed/Locked` slot.
- **Buyer-Only Pre-OTP Code Visibility & Seller-Entry Strike Trade-Off:** After the `#1` buyer confirms the 3-point in-person inspection checklist, the server generates a single-use 4-digit `otpCode` revealed only to the buyer (hidden from the seller). When the seller enters an incorrect OTP at handover, strikes 1 and 2 persist atomically (`otpAttempts`) and write an immutable `OTP_WRONG_ATTEMPT` audit record; strike 3 applies the 7-day request block to the locked buyer (`OTP_3_STRIKE_BLOCK`) and promotes buyer `#2` cleanly. Persisting every attempt synchronously with `repo.mutate` + `safeCompareSecrets` prevents concurrent wrong submits from bypassing the 3-strike ceiling while giving Faculty Admin full audit traceability if a dispute arises.

---

## 3. Input Validation, XSS, Injection & File Safety (OWASP A03 / A08)

- **Strict Schema Validation (`shared/src/schemas/*` + `backend/src/middleware/validate.js`):** Every API request passes Zod v4 (`jitless: true`) `safeParse` validation across domain-split schemas (`authSchemas.js`, `listingSchemas.js`, `reportSchemas.js`) with trimmed lengths, phone/regId format rules, numeric bounds, and safe data-URI limits (`MAX_IMAGE_BYTES`).
- **HTML/Text Sanitization (`backend/src/utils/sanitize.js`):** Strips tags cleanly via `sanitize-html` (`allowedTags: []`) across listing titles, descriptions, roster CSV strings, and safety report details. No `dangerouslySetInnerHTML` or `eval` exists anywhere in the frontend (`npm run check:style` enforces cleanly).
- **Bracket-Injection & ReDoS Prevention:** ESLint `security/detect-object-injection` and `security/detect-unsafe-regex` run across all workspaces using `Map` lookups instead of unguarded dynamic property access.

---

## 4. Transport, Rate Limiting, Secrets & Dependency Hygiene (OWASP A05 / A06 / A09)

- **Helmet & CORS Allowlist (`backend/src/app.js`):** Enables security headers cleanly via `helmet()` and validates request origins explicitly against `CORS_ORIGIN`. JSON body size is capped at `700kb`.
- **Rate Limiting, O(1) Revocation/Lockout & Demo Isolation (`backend/src/middleware/rateLimiters.js`, `authLockoutService.js`):** Enforces tiered limits on auth (`authLimiter`), OTP (`otpLimiter`), roster lookups (`rosterLookupLimiter`: `20 req / 15 min` per IP with `Cache-Control: no-store` and `Retry-After`), and general mutations (`writeLimiter`). JWT `jti` revocations and progressive IP/account lockouts resolve via `O(1)` repository `Map` lookups (`tokenRevocationsByJti`, `authLockoutsByKey`) with expired records pruned automatically during min-heap sweeper ticks. Demo endpoints (`/api/auth/demo-users`, `/api/auth/demo-switch`, `/api/demo/reset`) return `404` when demo mode is off, `/api/demo/reset` requires a verified `x-admin-token`, and `demo-switch` strictly allows `DEMO_USER_IDS`.
- **Atomic Persistence & Concurrency Serialization:** Repository writes enqueue onto a sequential Promise mutex, persist atomically (`writeFile` temp -> `rename` in JSON mode or `findOneAndUpdate` conditionals in MongoDB mode), and pass 25-parallel OTP concurrency tests with zero double-locks or OTP reuse.
- **Secret Hygiene & Zero High/Critical CVEs:** `scripts/check-secrets.mjs` scans every tracked repository file for leaked keys, tokens, or `.env` files, and `npm run audit` verifies 0 High/Critical production vulnerabilities.
