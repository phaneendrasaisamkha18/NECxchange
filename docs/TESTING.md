# NECxchange Testing & Verification Report (`docs/TESTING.md`)

Verification enforces unit, concurrency, API integration, security/style linting, V8 code coverage thresholds, bundle-budget checks, synthetic scale benchmarks, full-stack Playwright E2E flows, and `@axe-core/playwright` WCAG 2.1 AA compliance.

---

## 1. Automated Test Suites (`vitest.config.js` & `e2e/playwright.config.js`)

| Suite                                                                            | Scope                                                                                                                                                                                     | Command                 | Status         |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------- |
| **Shared Domain Rules** (`shared/tests/rules.test.js`)                           | Category inference, FIFO queues, dual inspection, urgency codes, impact savings, advisor ranking                                                                                          | `npm run test:coverage` | **7/7 Passed** |
| **Backend Cache & Security** (`backend/tests/unit/securityAndCache.test.js`)     | Scrypt hashes, constant-time compare, HTML sanitization, LRU+TTL cache invalidation, Min-Heap sweeper                                                                                     | `npm run test:coverage` | **5/5 Passed** |
| **Backend Concurrency** (`backend/tests/concurrency/queueConcurrency.test.js`)   | Parallel queue joins, race-free `#1` locking & serial write mutex integrity                                                                                                               | `npm run test:coverage` | **2/2 Passed** |
| **Backend API Integration** (`backend/tests/api/governanceApi.test.js`)          | Auth, RBAC (`403`), OTP 3-strike block, Need help escalation, case files, roster upload, rate limiting (`HTTP 429`)                                                                       | `npm run test:coverage` | **5/5 Passed** |
| **Frontend WCAG Theme Tokens** (`frontend/tests/unit/theme.test.js`)             | Contrast ratio verification (`>=4.5:1` text, `>=3:1` UI controls) on Tailwind color tokens                                                                                                | `npm run test:coverage` | **3/3 Passed** |
| **Frontend Governance Rules** (`frontend/tests/unit/rules.test.jsx`)             | Roster sign-up lock, CSV import, pre-OTP checklist, 48h timeout, Need help escalation, mandatory notes                                                                                    | `npm run test:coverage` | **5/5 Passed** |
| **Frontend Feature Coverage** (`frontend/tests/unit/features.test.jsx`)          | Unrestricted Sell without dropdown, Advisor shortage + Rs. 0-first + pass-it-on nudge, Hub savings breakdown                                                                              | `npm run test:coverage` | **3/3 Passed** |
| **Frontend UI & Formatting** (`frontend/tests/unit/componentsCoverage.test.jsx`) | Validation, date/currency formatters, `ListingCard`, `OtpBanner`, `ReportModal`, `InspectionChecklistBox`, `AdminShell`, `EmptyState`                                                     | `npm run test:coverage` | **4/4 Passed** |
| **Playwright E2E & Accessibility** (`e2e/necxchange.spec.js`)                    | Flows 1–6 against live Express (`:4174`) + Vite (`:4173`), offline `localStorage` fallback, keyboard tab flow, `360px`/`1440px` zero horizontal overflow, Axe WCAG 2.1 AA across 9 routes | `npm run test:e2e`      | **5/5 Passed** |

---

## 2. Code Coverage Thresholds (`vitest.config.js`)

Enforced gates: **`lines >= 80%`**, **`statements >= 80%`**, **`functions >= 70%`**, **`branches >= 68%`**.  
Verified run (`8` test files, `34` tests):

- **Statements:** `80.46%`
- **Branches:** `71.14%`
- **Functions:** `74.89%`
- **Lines:** `80.43%`

---

## 3. Scale & Performance Benchmarks (`scripts/bench.mjs`)

Synthetic dataset: **10,000 listings** across **5,000 registered NEC students** with indexed lookup and binary Min-Heap expiration sweeps:

- **Browse query `p95` latency:** `4.51 ms`
- **Lock timeout sweep latency:** `0.17 ms`
- **Production Entry JS Bundle (`check-bundle.mjs`):** `138.10 KB` gzip (`37` lazy chunks total; cap `<= 200 KB` entry, `<= 80 KB` lazy chunks).
