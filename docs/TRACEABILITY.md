# NECxchange Requirements & Scorecard Traceability (`docs/TRACEABILITY.md`)

Every functional rule, UI behavior, and engineering criterion maps directly to tested implementation modules and automated checks.

---

## 1. Campus Functional Rules Matrix

| Rule                                                      | Implementation (`shared/` / `backend/` / `frontend/`)                                                            | Automated Verification                                                                 |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Rule 1: Roster-Only Sign-Up & CSV Upload**              | `shared/src/rules/roster.js`, `authService.js`, `authLocal.js`, `SignUpScreen.jsx`, `AdminRosterTab.jsx`         | Vitest `rules.test.jsx`, `governanceApi.test.js`, Playwright Flow 1                    |
| **Rule 2: Dual 3-Point Inspection Before OTP**            | `shared/src/rules/handover.js`, `queueService.js`, `queueLocal.js`, `InspectionChecklistBox.jsx`                 | Vitest `rules.test.jsx`, `shared/tests/rules.test.js`, Playwright Flow 1 & 2           |
| **Rule 4: Faculty Case File (`/admin/cases/:reportId`)**  | `backend/src/services/reportQueries.js`, `reportQueriesLocal.js`, `AdminCaseFileView.jsx`                        | Vitest `governanceApi.test.js`, `rules.test.jsx`, Playwright Flow 3                    |
| **Rule 5: Mandatory Written Faculty Note**                | `reportService.js`, `reportLocal.js`, `AdminCaseFileView.jsx`, `AdminOverviewAndFlagsTabs.jsx`                   | Vitest `rules.test.jsx`, Playwright Flow 3                                             |
| **Rule 7: 48-Hour Lock Timeout Auto-Release**             | `backend/src/scheduler/expirySweeper.js`, `queueLocal.js` (`runLockTimeoutSweep`)                                | Vitest `shared/tests/rules.test.js`, `rules.test.jsx`, benchmark (`scripts/bench.mjs`) |
| **Rule 13: "Need help" Immediate Escalation**             | `reportRoutes.js` (`/reports/need-help`), `reportLocal.js`, `HistoryMeetupSections.jsx`, `ItemHandoverPanel.jsx` | Vitest `governanceApi.test.js`, `rules.test.jsx`, Playwright Flow 3                    |
| **Rule 15 & 16: Style & Quality Gates**                   | `scripts/check-style.mjs`, `eslint.config.js`, `vitest.config.js`, `scripts/verify.mjs`                          | `npm run verify`                                                                       |
| **Gender Isolation & 7 Branches**                         | `shared/src/constants.js`, `listingProjections.js`, `BrowseScreen.jsx`, `PortalTrustStrip.jsx`                   | Vitest `shared/tests/rules.test.js`, Playwright Flow 1                                 |
| **FIFO Queue, 2-Request Cap, 3 Wrong OTP -> 7-Day Block** | `shared/src/rules/queue.js`, `shared/src/rules/handover.js`, `queueService.js`                                   | Vitest `concurrency/queueConcurrency.test.js`, Playwright Flow 2                       |
| **Unrestricted Sell (No Category Select) + Auto-Tagging** | `shared/src/rules/category.js`, `SellScreen.jsx`, `SellDetailsAndPhotoSections.jsx`                              | Vitest `features.test.jsx`, `shared/tests/rules.test.js`, Playwright Flow 1            |
| **Advisor Shortages, Rs. 0 First & Pass-It-On**           | `shared/src/rules/advisor.js`, `advisorService.js`, `AssistantScreen.jsx`                                        | Vitest `features.test.jsx`, `shared/tests/rules.test.js`                               |
| **Impact Hub Money Saved & Reused by Category**           | `shared/src/rules/impact.js`, `reportQueries.js`, `HubScreen.jsx`                                                | Vitest `features.test.jsx`, `shared/tests/rules.test.js`                               |

---

## 2. Engineering Scorecard Enforcement

| Criterion                       | Target Mechanism                                                                                                                                                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Code Quality**                | Modular workspace split (`<=250` lines/file, `<=30` non-UI / `<=60` JSX lines/fn, complexity `<=8`, `curly: all`, JSDoc, Prettier, Knip 0 unused files/deps/exports, Madge 0 cycles)                                           |
| **Problem Statement Alignment** | Zero-rupee donations (`Rs. 0` prioritized), fair student resale, shortage tracker, reuse savings KPI (`Estimated Money Saved`), campus-verified gear circulation                                                               |
| **Security**                    | Salted `scrypt` passkeys, HS256 JWT + separate Admin guard, Zod validation, `sanitize-html`, CORS allowlist, Helmet headers, tiered `express-rate-limit` (429 tested), 0 secrets, 0 High/Critical prod CVEs                    |
| **Efficiency**                  | Secondary `Map` indexes (`O(1)` lookup), binary Min-Heap expiry sweeper (`O(log n)`), bounded LRU+TTL cache with write invalidation, lazy routes, Vite gzip entry `<=200 KB` (`check-bundle.mjs`), 10k-listing benchmark       |
| **Testing & Verification**      | 8 Vitest suites (`>=80%` V8 coverage thresholds) including concurrency & HTTP 429 tests + 5 full-stack Playwright E2E specs                                                                                                    |
| **Accessibility & UI Craft**    | Single Tailwind token palette, WCAG AA contrast ratio Vitest assertions (`>=4.5:1` / `>=3:1`), live `@axe-core/playwright` scans across 9 views (0 violations), `360px`/`1440px` zero horizontal overflow, live offline banner |
