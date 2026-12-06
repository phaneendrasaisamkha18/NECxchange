# NECXchange (NECxchange)

**Peer-to-Peer Academic Equipment Sharing & Anti-Ragging Governance Platform**
Built for **Narayana Engineering College (NEC), Nellore** | `PromptWars x Narayana! 2026` | `Theme 12: Open Innovation`

---

## 1. Project Overview

**NECXchange** is an institutional campus marketplace and student-welfare portal designed exclusively for **Narayana Engineering College (NEC), Nellore**. It enables seniors and juniors to circulate verified academic gear safely within campus without middlemen, waste, or privacy exposure.

### Problem Statement
Every academic semester, incoming and continuing engineering students face unnecessary expenses and last-minute shortages for mandatory coursework supplies—such as mini drafters, laboratory aprons, scientific calculators, and reference textbooks—while graduating seniors leave usable equipment idle. **NECXchange** prevents academic gear waste and student shortages across NEC by passing unused equipment securely between verified students under faculty anti-ragging oversight.

---

## 2. Key Features & Governance

### Roster-Only Student Verification & Gender-Scoped Portals
- **College Roster Enforcement:** Account sign-up is permitted only when the student's 12-character NEC `Reg'd ID` exists on the verified college roster (`storage.js`). `Gender`, `Academic Year`, and `Branch` are automatically populated from the roster and locked in the sign-up form; unlisted IDs are rejected.
- **Admin Roster CSV Upload:** Faculty can upload or paste a CSV (`RegId,Gender,Year,Branch`) in the `/admin` **Roster** tab to add or update pre-verified students.
- **Unique Phone & SHA-256 Security:** Every account enforces a unique `Reg'd ID` and unique 10-digit mobile number. Passkeys are hashed using deterministic `SHA-256` (`src/services/cryptoService.js`) with a 3-step phone OTP reset flow (`/forgot-passkey`).
- **Strict Gender Isolation:** Student portals are strictly separated (`Male` <-> `Male` and `Female` <-> `Female`) across all 7 NEC branches (`CSE`, `ECE`, `EEE`, `AI`, `AIML`, `Civil`, `Mechanical`).

### Sell & Zero-Rupee Donation Box
- **Senior Eligibility & Hall Ticket Lock:** Only `2nd`, `3rd`, and `4th` year students can publish listings. Posting requires matching `Reg'd ID` plus a `Hall Ticket No.`, which locks permanently to the senior's profile on first save. `1st` year students operate in browse-and-request mode (`Reg'd ID` verification).
- **Dual Modes (`Sell` & `Donate`):** Seniors can price gear in Rupees (`Rs.`) or select `Donate` to force the price to `Rs. 0` (`FREE`) and route items into the **Donation Box**.
- **2-Column Listing Workflow:** Includes live card preview, senior verification summary, and client-side photo compression (`<= 300 KB`).

### FIFO Request Queue, Inspection Checklist & 4-Digit OTP Handover
- **Strict FIFO Queue (`#1, #2...`):** Buyers join an ordered queue capped at **2 active requests per buyer**. Seller phone numbers, block/classroom details, and meet-up spots (`A-Block`, `B-Block`, `Canteen`, `Library`) remain hidden until the seller locks `#1`.
- **48-Hour Lock Timeout:** If a `Fixed/Locked` item has no completed handover after `48` hours, the system automatically releases the lock to `#2` (or reopens the listing) with no penalty to the buyer and logs a `LOCK_TIMEOUT_48H` event in the Audit Log.
- **Pre-OTP 3-Point Inspection Checklist:** Before the seller can enter the 4-digit handover OTP, **both** seller and buyer must confirm: `Matches photo`, `Working`, and `No damage`. Both confirmation results and timestamps are preserved on the formal **Handover Summary Card** (`SOLD` / `DONATED`).
- **10-Minute OTP & 3-Strike Safeguard:** Sellers send a 4-digit OTP valid for 10 minutes. Entering 3 wrong OTPs auto-advances the lock to `#2`, applies a **7-day request block** on the buyer, and logs a Wrong-OTP Flag for Admin review.

### Faculty / Anti-Ragging Case Files, Escalation & AI Layer
- **"Need help" Immediate Escalation:** Active locked meet-ups include a **Need help** button for both parties that immediately files a `High`-urgency safety report with frozen order evidence and opens its Faculty Case File (`/admin/cases/:reportId`).
- **Dedicated Faculty Case Files (`/admin/cases/:reportId`):** Each conduct report opens a structured case page showing:
  - Chronological order, queue change, inspection, and OTP timeline (`auditEvents`).
  - The reported student's prior reports and wrong-OTP flags.
  - Evidence snapshot frozen at the exact moment the report was filed.
  - Explicit **Urgency Reason Codes** showing which rule produced `High` or `Medium` priority.
- **Mandatory Written Notes & 2-Month Suspensions:** Faculty cannot submit **Resolve** or **2-Month Suspend** without a written review/disciplinary note. Notes are archived in the Case File and displayed in the **Governance & Enforcement Audit Log**. Suspensions enforce a 2-month ban (with automatic restoration on expiry), remove active listings, clear queue spots, and unlock affected buyers.
- **Campus Gear Advisor & Urgency Triage (`src/services/aiService.js`):** Branch/year bundle checklist matcher against live gender-portal listings plus rule-based urgency classification.

---

## 3. Architecture & Folder Structure

```text
NECxchange/
├── README.md                              # Root project documentation, design system, rules & tests
├── vercel.json                            # Root Vercel build & SPA rewrite configuration
├── .gitignore
├── docs/
│   └── screenshots/                       # Playwright mobile (390px) & desktop (1280px) smoke captures
└── frontend/
    ├── .prettierrc                        # Prettier + prettier-plugin-tailwindcss config
    ├── eslint.config.js                   # ESLint flat config (React, Hooks, jsx-a11y)
    ├── vitest.config.js                   # Vitest (jsdom + RTL) configuration
    ├── playwright.config.js               # Playwright E2E configuration
    ├── scripts/
    │   └── check-style.mjs                # Build-time banned style, token, font, opacity & text check
    ├── index.html                         # Fonts (Newsreader, IBM Plex Sans, IBM Plex Mono)
    ├── package.json                       # Scripts: dev, build, format, lint, check:style, test, test:e2e
    ├── tailwind.config.js                 # Single source of truth for all colours, fonts & scales
    ├── vite.config.js
    ├── vercel.json                        # Subfolder Vercel SPA rewrite configuration
    ├── tests/
    │   ├── unit/
    │   │   ├── setup.js
    │   │   ├── theme.test.js              # Vitest WCAG AA contrast verification from tailwind tokens
    │   │   └── rules.test.jsx             # Vitest tests (roster, inspection, 48h timeout, notes, Need help)
    │   └── e2e/
    │       ├── necxchange.spec.js         # Playwright flows (signup/OTP, 3 wrong OTPs, Need help -> suspend)
    │       └── visual-smoke.spec.js       # 390px & 1280px visual screenshots + axe-core contrast checks
    └── src/
        ├── App.jsx                        # BrowserRouter routes (/admin/cases/:reportId included)
        ├── main.jsx
        ├── index.css                      # Vellum/paper CSS base, tabular/slashed-zero mono & print rules
        ├── data/
        │   └── seed.js                    # Roster, users, listings, queues, reports, flags & auditEvents
        ├── lib/                           # Constants, formatting, token-backed SVG photos & validation
        ├── services/                      # Async { ok, data, error } layer & storage.js adapter
        ├── state/
        │   └── AppContext.jsx             # Central React Context store (calls src/services/ only)
        └── ui/
            ├── components/                # Shared accessible UI primitives, BrandLogo & sketches/
            └── screens/                   # Student & Faculty editorial screens
```

### Cloud & Live Backend Readiness
- **Single Storage Adapter (`frontend/src/services/storage.js`):** No UI component or React Context accesses `localStorage` directly; every operation flows through `src/services/` async `{ ok, data, error }` contracts for straightforward migration to Supabase, Firebase, or a REST backend.

---

## 4. Setup, Installation, Testing & Build Instructions

### Prerequisites
- Node.js `18.x` or newer
- `npm` `9.x` or newer

### Local Development
```bash
# 1. Clone the repository
git clone https://github.com/phaneendrasaisamkha18/NECxchange.git
cd NECxchange/frontend

# 2. Install dependencies
npm install

# 3. Start the local Vite development server
npm run dev
```
Open the local URL displayed in your terminal (default: `http://127.0.0.1:5173/`).

### Quality Gates & Automated Tests
```bash
# Inside NECxchange/frontend

# Format code with Prettier + Tailwind class sorting
npm run format

# Run ESLint across all source and test files
npm run lint

# Run automated style, token, opacity & governance check
npm run check:style

# Run Vitest unit, rule & WCAG AA contrast tests
npm run test

# Run Playwright headless Chromium E2E & visual smoke + axe-core checks
npm run test:e2e

# Run pre-build style check and build production bundle into frontend/dist/
npm run build
```

---

## 5. Demo Credentials & Portal Rules

### Portal Rules
- **Roster Requirement:** Only `Reg'd ID` values on the NEC Roster can sign up (`24NEC0000591`, `24NEC0000592`, `23NEC0000601`, `22NEC0000705` are pre-seeded as available pending sign-up IDs alongside the 8 demo accounts).
- **Hall Ticket Requirement:** Optional at sign-up, mandatory on first listing by `2nd–4th` year seniors, and locked once saved. `1st` year students can browse and request items using `Reg'd ID` only.
- **Active Queue Limit:** Up to `2` active requests (`pending` or `locked`) per buyer; `48`-hour lock timeout auto-releases `#1` to `#2` with no penalty.
- **OTP Lockout Rule:** `3` wrong handover OTPs advance the lock to `#2`, flag the buyer in Admin, and apply a `7`-day request block.

### Prototype Demo Credentials
All seeded student accounts use the demo passkey **`nec123`** (`SHA-256` hashed) and can also be switched in one click from `/login`:

| Portal | Reg'd ID | Student | Year & Branch | Hall Ticket | Role Notes |
| --- | --- | --- | --- | --- | --- |
| Male | `22NEC0000501` | Karthik Reddy | 3rd Yr CSE | `22711A0501` | Senior Seller · Active OTP Handover |
| Male | `24NEC0004201` | Sai Charan | 1st Yr AIML | — | 1st-Year Buyer · Locked `#1` (Has OTP) |
| Male | `23NEC0000412` | Mahesh Babu K | 2nd Yr ECE | `23711A0412` | Senior Seller & Queue `#2` |
| Female | `21NEC0000405` | Divya Lakshmi | 4th Yr ECE | `21711A0405` | Senior Seller · Active OTP Handover |
| Female | `24NEC0004302` | Ananya Sharma | 1st Yr AI | — | 1st-Year Buyer · Locked `#1` (Has OTP) |

- **Faculty / Anti-Ragging Admin Portal (`/admin`):** Prototype PIN **`2026`**
- **Reset Sample Data:** Click **Reset Sample Data** on `/login` or in the `/admin` sidebar to restore all seed accounts, roster entries, queues, and reports.

---

## 6. Design System

### Colour Tokens (`frontend/tailwind.config.js` Single Source of Truth)
Raw hex values are prohibited outside `frontend/tailwind.config.js`:

| Token | Hex | Intended Role |
| --- | --- | --- |
| `vellum` | `#F5F3EE` | Primary page canvas |
| `paper` | `#FBFAF7` | Raised header & table hover canvas |
| `white` | `#FFFFFF` | Inputs, modals, OTP banner, listing cards |
| `ink` | `#0F172A` | Body text and primary headings |
| `ink-2` | `#1E293B` | Secondary headings & table headers |
| `slate` | `#475569` | Secondary copy and pencil-sketch strokes |
| `slate-muted` | `#5F6B7A` | Captions (`>= 14px` only) & 3:1 input borders |
| `hairline` | `#DDD8CB` | Structural hairlines and table row dividers |
| `rule-strong` | `#C4BDAA` | Major section & sticky table-header rules |
| `navy` (`hover`) | `#12263F` (`#0C1C30`) | Primary buttons, brand emblem, Admin sidebar chrome |
| `teal` | `#0F5E63` | Links, focus rings, active tab underlines |
| `brass` | `#8A6A2F` | Thin page-title rules & section numerals (`>= 18px` or `14px` bold) |

Semantic status pairs (`>= 4.5:1` WCAG AA contrast):
- **Emerald:** `#15803D` on `#F0FDF4` (`OPEN`, `FREE`, `DONATED`, `RESOLVED`)
- **Amber:** `#92400E` on `#FEFCE8` (`LOCKED`, `OTP`)
- **Crimson:** `#B91C1C` on `#FEF2F2` (`HIGH`, `SUSPENDED`)

### Typography & Type Scale (`frontend/index.html` + `tailwind.config.js`)
- **Headings (`serif`):** `Newsreader` (500, 600, 700, italic for the hero slogan), fallback `Georgia, serif`; `-0.01em` tracking, ink color, thin `brass` rule under page titles only.
- **UI & Body (`sans`):** `IBM Plex Sans` (400, 500, 600), fallback `system-ui, sans-serif`.
- **Data (`mono`):** `IBM Plex Mono` (400, 500) with `tabular-nums` and `slashed-zero` for Reg'd IDs, Hall Ticket numbers, OTPs, queue ranks, timestamps, and status badges.
- **Scale:** Hero `32/36` (mobile) and `48/52` (desktop); H1 `28/34` -> `34/40`; H2 `22/28`; H3 `18/24`; Body `16/26`; Small `14/20`; Label `12/16` uppercase (`0.08em`), never below `12px`.

### The Box Rule & Editorial Layout
- **Maximum one level of bordered container:** Bordered boxes never nest inside another bordered box.
- **Bordered / filled containers allowed only for:** Listing cards (`<= 8px` radius), forms & inputs, modals & dialogs, the OTP banner, KPI figures, and status badges.
- **Decluttered metadata:** Nested sub-boxes are replaced by hairline definition rows (`label` left, `value` right), plain arrowed action rows (`/hub`), hairline-divided rule quadrants (`/login`), calm KPI strips and sticky `rule-strong` tables without zebra striping (`/admin`), and ruled timelines (`/admin/cases/:reportId`).

### Pencil-Sketch Technical Background Motifs (`src/ui/components/sketches/`)
- **Components:** `MiniDrafter`, `LabApron`, `ScientificCalculator`, `EngineeringCompass`, and `DraftingBackdrop.jsx`.
- **Drafting Spec:** Pure vector strokes (`stroke="currentColor"`, `fill="none"`, `1px–1.25px`, `vector-effect="non-scaling-stroke"`), `0.5px` offset double-stroke outlines, dashed construction lines, centerlines, dimension arrows, and ticks. Zero filters, blurs, glows, gradients, or masks.
- **Opacity & Placement:** Controlled via single constants (`SKETCH_OPACITY = 0.05`, `SKETCH_OPACITY_ADMIN = 0.03`, capped `<= 0.055`). Placed strictly in corners/margins (`/` shows MiniDrafter bottom-right + EngineeringCompass top-left; `/login` shows LabApron right edge; `/hub` shows ScientificCalculator bottom-right; `/admin` shows EngineeringCompass at `0.03`), capped to at most one sketch on mobile, and hidden on `@media print` and `@media (prefers-contrast: more)`.

### Banned Style & Governance Rules (`frontend/scripts/check-style.mjs`)
Production builds automatically fail on any violation of:
1. Emojis anywhere in `src/`, `index.html`, SVGs, or `README.md`.
2. Tailwind or CSS classes from the purple, violet, fuchsia, pink, or indigo colour families.
3. Any CSS/SVG gradient utilities, functions (`linear`/`radial`/`conic`), gradient stop helpers, or SVG gradient masks.
4. Glow effects, large-blur shadows, drop-shadow glows, or pulse animations.
5. Glassmorphism blur filters on translucent panels.
6. Decorative generative-AI icon glyphs from `lucide-react`.
7. Prohibited legacy sustainability tagline phrases checked by `scripts/check-style.mjs`.
8. Sketch opacity values exceeding `0.055`.
9. Raw hex colour literals outside `frontend/tailwind.config.js`.
10. Fonts outside `Newsreader`, `IBM Plex Sans`, and `IBM Plex Mono` (and their fallbacks), or sub-`12px` font classes.

---

## 7. Changelog

- **Visual, Typographic & Colour Upgrade (Archival Drafting Edition):**
  - Replaced legacy colour/font classes with a single-source-of-truth token system in `tailwind.config.js` (`vellum`, `paper`, `white`, `ink`, `ink-2`, `slate`, `slate-muted`, `hairline`, `rule-strong`, `navy`, `teal`, `brass`, and semantic Emerald/Amber/Crimson) and Google Fonts (`Newsreader`, `IBM Plex Sans`, `IBM Plex Mono` with tabular slashed-zero numerals).
  - Eliminated nested boxes across all 11 routes, `ListingCard`, `PortalTrustStrip`, `InspectionChecklistBox`, `ReportModal`, `/`, `/login`, `/hub`, and `/admin` in favour of hairline definition rows, arrowed hub rows, a number impact strip, sticky `rule-strong` admin tables, and a ruled case timeline.
  - Added inline SVG pencil-sketch technical drafting motifs (`MiniDrafter`, `LabApron`, `ScientificCalculator`, `EngineeringCompass`, `DraftingBackdrop`) with strict `<= 0.055` opacity (`0.03` on Admin) and print/high-contrast suppression.
  - Extended `scripts/check-style.mjs`, added Vitest WCAG AA token contrast assertions (`tests/unit/theme.test.js`), and added Playwright 390px/1280px visual smoke + `axe-core` contrast verification (`tests/e2e/visual-smoke.spec.js`, screenshots in `docs/screenshots/`).
