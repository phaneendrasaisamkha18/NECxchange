# NECxchange

**Peer-to-Peer Academic Gear Exchange & Faculty Anti-Ragging Governance Platform**  
Built for **Narayana Engineering College (NEC), Nellore** | `PromptWars x Narayana! 2026` | `Theme 12: Open Innovation`

---

## 1. Problem Statement & Core Architecture

**Problem Statement:** _"Prevent academic gear waste and student shortages across NEC by passing unused equipment between students."_

NECxchange circulates verified academic equipment (`drafters`, `lab aprons`, `scientific calculators`, engineering textbooks, and general campus gear) safely between senior and junior students across NEC through:

- **Zero-Rupee Donation Box & Fair Campus Resale:** Encourages zero-cost peer donations (`Rs. 0` prioritized first in advisor recommendations) alongside affordable student-to-student handovers inside isolated `Male` and `Female` campus portals.
- **Unrestricted Senior Publishing (`Sell/Donate`):** `2nd`–`4th` year seniors list any academic item freely without a restrictive category select box; canonical tags (`drafter`, `lab apron`, `scientific calculator`, `books`, `other`) are inferred automatically from item text for Impact Hub metrics and Advisor shortage detection.
- **Campus Gear Advisor & Impact Hub:** Maps department/semester gear shortages across all `7` NEC branches (`CSE`, `ECE`, `EEE`, `AI`, `AIML`, `Civil`, `Mechanical`), surfaces `Rs. 0` donations first, prompts graduating buyers/donors to pass items onward (`pass-it-on`), and tracks **Estimated Money Saved (`Rs.`)** plus **Reused by Category**.
- **Safety-First Governance:** Enforces roster-verified registration, Hall Ticket locking for sellers, FIFO `#1` buyer locking (capped at `2` active requests per student), `48`-hour lock timeout auto-release, dual `3`-point physical inspection prior to `4`-digit OTP verification, `3`-strike wrong-OTP 7-day blocks, **"Need help"** instant escalation to Faculty Case Files (`/admin/cases/:reportId`), mandatory written faculty notes, and 2-month suspension enforcement.

---

## 2. Monorepo Structure

```text
NECxchange/
├── shared/       # Shared constants, Zod schemas, formatting & pure business rules (@necxchange/shared)
├── backend/      # Hardened Express REST API, O(1) indexed store, Min-Heap sweeper, LRU+TTL cache (@necxchange/backend)
├── frontend/     # Code-split React 18 + Vite + Tailwind SPA with automatic offline localStorage fallback
├── e2e/          # Full-stack Playwright E2E, @axe-core/playwright WCAG 2.1 AA & responsive checks
├── scripts/      # Automated gates: setup, style/token guard, secret scanner, bundle budget, 10k benchmark, verify
└── docs/         # ARCHITECTURE.md, API.md, SECURITY.md, TESTING.md, TRACEABILITY.md, AUDIT.md, DECISIONS.md
```

---

## 3. Setup, Local Run & Verification Commands

### Prerequisites

- Node.js `>= 20` (`.nvmrc` pinned to `24`) and npm `>= 10`.

### First-Time Setup & Full-Stack Dev

```bash
npm install
npm run setup        # Generates safe local .env defaults when absent (never commits secrets)
npm run dev          # Starts Express API (:4000) + Vite frontend (:5173) concurrently
```

### Individual & Full Quality Gate Commands

```bash
npm run format           # Prettier + Tailwind CSS class sorting across monorepo
npm run lint             # ESLint across shared, backend, frontend, e2e, and scripts
npm run check:style      # Blocks emojis, forbidden palettes/gradients, banned AI icons, and banned prose
npm run check:secrets    # Scans repository files for leaked credentials or tracked .env files
npm run quality:unused   # Knip dead-file, unused-dependency & unused-export check
npm run quality:cycles   # Madge circular dependency detector
npm run build            # Workspace build (shared + Vite production bundle)
npm run check:bundle     # Enforces entry gzip <= 200 KB and lazy chunk gzip <= 80 KB
npm run test:coverage    # Vitest unit, security, concurrency & API integration tests (>=80% lines/stmts)
npm run test:e2e         # Full-stack Playwright E2E + Axe WCAG 2.1 AA + 360px/1440px overflow suite
npm run bench            # 10,000-listing / 5,000-student browse & Min-Heap sweep benchmark
npm run audit            # npm audit --omit=dev --audit-level=high
npm run verify           # Complete sequential release gate across every check above
```

---

## 4. Engineering Documentation Index

- [Architecture & Data Flow](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [OWASP Security Controls](docs/SECURITY.md)
- [Testing, Coverage & Benchmark Report](docs/TESTING.md)
- [Requirements & Scorecard Traceability](docs/TRACEABILITY.md)
- [Baseline Audit & Remediation Log](docs/AUDIT.md)
- [Autonomous Technical Decisions](docs/DECISIONS.md)
