# NECxchange Security Hardening (`docs/SECURITY.md`)

All controls below follow OWASP Top 10 principles and are enforced in code, automated API security tests, and repository scanners.

---

## 1. Authentication, Session & Credential Protection

- **Salted Password Hashing (`backend/src/utils/crypto.js`):** New sign-ups and password resets hash student passkeys with `crypto.scryptSync` (`salt:hash`, random 16-byte salt) and verify using `crypto.timingSafeEqual`. Legacy seeded SHA-256 demo accounts remain verifiable without storing plaintext passkeys.
- **Short-Lived Signed JWTs (`backend/src/middleware/auth.js`):**
  - Student tokens (`tokenType: 'student'`) and Faculty Admin tokens (`tokenType: 'admin'`) are signed with HS256 (`JWT_SECRET`) and explicit `8h` / `4h` lifetimes.
  - Admin endpoints enforce `requireAdmin` (`backend/src/middleware/requireAdmin.js`) verifying a valid `adminToken` (`x-admin-token` header) — student tokens cannot invoke `/api/admin/*` or `/api/auth/roster` POST.
  - Suspended students (`suspendedUntil > now`) are blocked on login AND rejected mid-session inside `requireAuth`.
- **Fail-Fast Production Env Safety (`backend/src/config/env.js`):** Refuses startup in `NODE_ENV=production` if `JWT_SECRET` is `< 32` characters or a placeholder, `CORS_ORIGIN === '*'`, or `ADMIN_PIN` uses the demo PIN (`2026`).

---

## 2. Access Control, Data Privacy & Gender Portal Isolation (OWASP A01 / A04)

- **Gender Isolation:** Both `@necxchange/backend` (`listingService`, `queueService`, `advisorService`) and `frontend/src/services/local/` check `viewer.gender === listing.sellerGender`. Male accounts cannot view, request, inspect, or submit OTPs on Female listings (and vice versa).
- **Pre-Lock Contact Redaction (`backend/src/services/listingProjections.js`):** Seller phone numbers (`sellerPhone`), block/classroom (`sellerBlock`, `sellerClassNo`, `sellerSection`), and `meetUpSpot` / `otpCode` are masked until the caller is the listing seller OR the `#1` buyer actively holding the `Fixed/Locked` slot.
- **Buyer-Only Pre-OTP Code Visibility:** The 4-digit handover `otpCode` is returned to the locked buyer `#1` for verbal sharing at meet-up, while hidden from the seller so the seller must enter what the buyer reads physically after dual 3-point inspection.

---

## 3. Input Validation, XSS, Injection & File Safety (OWASP A03 / A08)

- **Strict Schema Validation (`shared/src/schemas.js` + `backend/src/middleware/validate.js`):** Every API request passes Zod `safeParse` validation with trimmed lengths, phone/regId format rules, numeric bounds, and safe data-URI limits (`MAX_IMAGE_BYTES`).
- **HTML/Text Sanitization (`backend/src/utils/sanitize.js`):** Strips tags cleanly via `sanitize-html` (`allowedTags: []`) across listing titles, descriptions, roster CSV strings, and safety report details. No `dangerouslySetInnerHTML` or `eval` exists anywhere in the frontend (`npm run check:style` enforces cleanly).
- **Bracket-Injection & ReDoS Prevention:** ESLint `security/detect-object-injection` and `security/detect-unsafe-regex` run across all workspaces using `Map` lookups instead of unguarded dynamic property access.

---

## 4. Transport, Rate Limiting, Secrets & Dependency Hygiene (OWASP A05 / A06 / A09)

- **Helmet & CORS Allowlist (`backend/src/app.js`):** Enables security headers cleanly via `helmet()` and validates request origins explicitly against `CORS_ORIGIN`. JSON body size is capped at `700kb`.
- **Rate Limiting (`backend/src/middleware/rateLimiters.js`):** Applies tiered `express-rate-limit` windows on auth (`authLimiter`), OTP (`otpLimiter`), and write mutations (`writeLimiter`), verified by API integration tests returning `HTTP 429`.
- **Atomic File Writes & Concurrency Serialization:** Repository writes enqueue onto a sequential Promise mutex and commit atomically (`writeFile` temp -> `rename`) so concurrent requests cannot corrupt state or double-lock queues.
- **Secret Hygiene & Zero High/Critical CVEs:** `scripts/check-secrets.mjs` scans every tracked repository file for leaked keys, tokens, or `.env` files, and `npm run audit` verifies 0 High/Critical production vulnerabilities.
