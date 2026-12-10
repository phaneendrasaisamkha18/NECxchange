# NECxchange System Architecture (`docs/ARCHITECTURE.md`)

**Target Institution:** Narayana Engineering College (NEC), Nellore (`PromptWars x Narayana! 2026`, Theme 12: Open Innovation)  
**Problem Statement:** Prevent academic gear waste and student shortages across NEC by passing unused equipment between students.

---

## 1. Monorepo Workspaces & Module Boundaries

NECxchange uses npm workspaces (`shared`, `backend`, `frontend`) with clean unidirectional dependencies enforced by ESLint, `knip`, and `madge`:

```text
NECxchange/
├── shared/                      # @necxchange/shared — single source of truth for rules, schemas & formatting
│   ├── src/constants.js         # Branches (7), spots (4), inspection checks, lock timeouts, urgency keywords
│   ├── src/schemas/             # Domain-split Zod v4 validators (`authSchemas`, `listingSchemas`, `reportSchemas`) + barrel `schemas.js`
│   ├── src/format.js            # Normalization & student text sanitization helpers
│   └── src/rules/
│       ├── advisor.js           # Campus Gear Advisor matcher, shortages list, Rs. 0-first ranking & pass-it-on nudge
│       ├── category.js          # Auto-inference from title/description (no restrictive category dropdown)
│       ├── handover.js          # 4-digit OTP generation, 10-min expiry, 3-strike guard, inspection gates
│       ├── impact.js            # Estimated Money Saved & Reused by Category computation
│       ├── queue.js             # FIFO queue, #1 buyer lock, 2-request active limit, #2 promotion
│       ├── roster.js            # NEC roster lookup & CSV row parsing
│       └── urgency.js           # Deterministic High/Medium/Normal urgency classifier & reason codes
├── backend/                     # @necxchange/backend — hardened Express 4.22 REST API
│   └── src/
│       ├── app.js               # Helmet, CORS, rate limiters, LRU+TTL cache, min-heap sweeper, route mounting
│       ├── server.js            # Cluster-safe HTTP boot with graceful shutdown hooks
│       ├── config/env.js        # Fail-fast Zod environment validation (secrets, CORS, PIN, ports)
│       ├── db/
│       │   ├── indexes.js       # O(1) Map secondary indexes (regId, phone, gender listings, user queues, revocations, lockouts, reports)
│       │   ├── incrementalIndexes.js # O(delta) incremental index updates verified against full `buildIndexes(state)`
│       │   ├── mongoStore.js    # Hardened MongoDB Atlas adapter (`DB_DRIVER=mongo`) + `mongoAtomic.js`
│       │   ├── repository.js    # In-memory indexed store + async serial write-queue mutex
│       │   └── fileStore.js     # Symlink/traversal-confined atomic JSON temp-file + rename persistence (`DB_DRIVER=file`)
│       ├── scheduler/
│       │   └── expirySweeper.js # Min-heap O(log n) scheduler for 48h lock timeouts & 10-min OTP expiry
│       ├── middleware/          # JWT auth, Faculty Admin PIN guard, rate limiters, request-id logger, errors
│       ├── routes/ & controllers/
│       └── services/            # Auth, Listings, Projections, Queue, Reports, Queries, Advisor, Serializers
├── frontend/                    # @necxchange/frontend — React 18 + Vite + Tailwind CSS SPA
│   └── src/
│       ├── App.jsx              # Code-split lazy routes (React.lazy + Suspense)
│       ├── state/AppContext.jsx # Centralized student session & backend/offline sync context
│       ├── services/
│       │   ├── index.js         # Dual-mode facade ({ ok, data, error })
│       │   ├── api/             # Fetch AbortController client + auto offline fallback + backoff health probe
│       │   └── local/           # Complete browser localStorage mirror for standalone/offline resilience
│       └── ui/
│           ├── components/      # AppShell, AdminShell, PublicShell, OfflineBanner, InspectionChecklistBox, OtpBanner
│           └── screens/         # Welcome, Login, SignUp, ForgotPasskey, Browse, Sell, ItemDetail, History, Assistant, Hub, Admin
├── e2e/                         # Full-stack Playwright E2E, WCAG 2.1 AA (@axe-core/playwright) & responsive tests
├── scripts/                     # setup.mjs, check-style.mjs, check-secrets.mjs, check-bundle.mjs, bench.mjs, verify.mjs
└── docs/                        # Architecture, API, Security, Testing, Traceability, Audit, Decisions
```

---

## 2. End-to-End Request & Fallback Flow

```text
Browser UI (React Screens / Components)
  │  (strictly calls frontend/src/services/index.js — zero direct localStorage in UI)
  ▼
withBackendOrFallback(apiFn, localFn)
  ├──► Online (`VITE_API_BASE_URL` reachable)
  │      └──► Fetch API + AbortController (4.5s timeout) + Bearer JWT / x-admin-token
  │             └──► Express API (`backend/src/app.js`)
  │                    ├── Helmet + CORS + Rate Limiter + Request ID
  │                    ├── Zod Validation + Auth/Admin Middleware
  │                    ├── IndexedRepository (`Map` indexes + serial queue + atomic store)
  │                    ├── LruTtlCache (`browse` / `stats`, invalidated on every write)
  │                    └── ExpirySweeper (min-heap 48h lock timeout -> #2 + audit log)
  │
  └──► Offline / Standalone (`VITE_API_BASE_URL` unset or network failure)
         └──► Transparent LocalStorage Adapter (`services/local/` + `storage.js`)
                └──► Live `OfflineBanner` (`aria-live="polite"`) + exponential backoff `/api/health` recovery
```

---

## 3. Core Architectural Choices

1. **Zero Business-Rule Drift:** Queue promotion, category inference, inspection gating, impact calculations, urgency reason codes, roster CSV parsing, and Campus Advisor recommendations execute identically in `@necxchange/shared` whether online via Express or offline in `localStorage`.
2. **Performance & Algorithmic Efficiency:**
   - Lookups avoid full scans via secondary `Map` indexes (`usersById`, `usersByRegId`, `usersByPhone`, `listingsById`, `listingsByGender`, `requestsByBuyer`, `requestsByListing`, `reportsById`, `reportsByTargetUser`).
   - Timed lock releases and OTP expiries use a binary Min-Heap (`expirySweeper.js`) rather than linear `O(N)` interval scans.
   - Frequently queried `browse` catalog lists and Impact Hub `stats` use an in-memory bounded LRU + TTL cache invalidated cleanly on listing, queue, OTP, or admin state mutations.
3. **Resilient Accessibility & Typography:** Styled exclusively through centralized design tokens in `frontend/tailwind.config.js` (self-hosted `@fontsource/outfit` headings and `@fontsource/dm-sans` body copy under strict `font-src 'self'` CSP, with tabular monospace strictly scoped to `IdText` and `OtpCode`), WCAG AA contrast verified by Vitest + `@axe-core/playwright`, and enforced at build time by `scripts/check-style.mjs`.

---

## 4. Measured Benchmarks (10,000 Listings / 5,000 Users)

Measured via `npm run bench` (`scripts/bench.mjs` + `scripts/benchWrites.mjs`) in headless Node 26 after switching hot mutations to `incrementalIndexes.js`, O(1) Map security indexes, and allocation-free timestamp sorting:

| Operation                        | Measured p95 Latency | Budget Target | Implementation Backing                                |
| -------------------------------- | -------------------- | ------------- | ----------------------------------------------------- |
| Portal Browse (`getListings`)    | `1.58 ms`            | `< 5 ms`      | `activeListingsByPortal` Map bucket + ID-only LRU/TTL |
| Min-Heap Lock Expiry Sweep       | `0.30 ms`            | `< 1 ms`      | Binary `minHeap.js` + bounded batch incremental patch |
| Create Listing (`createListing`) | `2.72 ms`            | `< 10 ms`     | `patchListingCreateIndexes`                           |
| Queue Join (`requestItem`)       | `1.66 ms`            | `< 10 ms`     | `patchRequestJoinIndexes`                             |
| Seller Lock #1 (`acceptRequest`) | `0.70 ms`            | `< 10 ms`     | `createListingDeltaPatcher`                           |
| Queue Cancel (`cancelRequest`)   | `0.47 ms`            | `< 10 ms`     | `createListingDeltaPatcher`                           |
| Handover OTP (`verifyOtp`)       | `2.97 ms`            | `< 10 ms`     | `createListingDeltaPatcher`                           |
