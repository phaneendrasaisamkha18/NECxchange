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

### Student Verification & Gender-Scoped Portals
- **12-Character Registration ID & Unique Phone Enforcement:** Every student account requires a unique 12-character NEC `Reg'd ID` and unique 10-digit phone number.
- **SHA-256 Passkey Security:** Passkeys are hashed using deterministic `SHA-256` (`src/services/cryptoService.js`) with a 3-step phone OTP passkey recovery flow (`/forgot-passkey`).
- **Strict Gender Isolation:** Student portals are strictly separated (`Male` <-> `Male` and `Female` <-> `Female`) across browsing, queue requests, histories, and advisor matches.
- **All 7 NEC Engineering Branches:** Supports `CSE`, `ECE`, `EEE`, `AI`, `AIML`, `Civil`, and `Mechanical`.

### Sell & Zero-Rupee Donation Box
- **Senior Eligibility & Hall Ticket Lock:** Only `2nd`, `3rd`, and `4th` year students can publish listings. Posting a listing requires matching `Reg'd ID` plus a `Hall Ticket No.`, which permanently locks to the senior's profile on first submission. `1st` year students operate in browse-and-request mode (`Reg'd ID` verification).
- **Dual Modes (`Sell` & `Donate`):** Seniors can list items for fair student-to-student pricing (`Rs.`) or select `Donate` to force the price to `Rs. 0` (`₹0 FREE`) and route the listing into the **Donation Box**.
- **2-Column Listing Workflow:** Includes live card preview, senior verification summary, and client-side photo compression (`<= 300 KB`).

### FIFO Request Queue & 4-Digit OTP Handover
- **Strict FIFO Queue (`#1, #2...`):** Requests enter an ordered first-in, first-out queue capped at **2 active requests per buyer**.
- **Privacy Redaction Until Lock:** Seller phone numbers, block/classroom details, and meet-up spots stay hidden from general browsers and unlock strictly for the `#1` buyer once the seller accepts and sets `Fixed/Locked`.
- **Automatic `#2` Fallback:** Fixed campus meet-up spots (`A-Block`, `B-Block`, `Canteen`, `Library`) coordinate in-person inspection. If `#1` cancels or is marked as a no-show, the queue promotes `#2` automatically without penalty.
- **10-Minute 4-Digit OTP Handover:** Sellers issue a 4-digit handover OTP valid for 10 minutes. Confirming the code completes the exchange and generates formal **Handover Summary Cards** (`SOLD` / `DONATED`). Three consecutive wrong OTP attempts auto-reassign the lock to `#2`, apply a **7-day request block** on the buyer, and log a flag for Admin inspection.

### Faculty / Anti-Ragging Portal & AI Assistance
- **Shared-Store Governance Console (`/admin`):** Separate PIN-gated (`2026` prototype PIN) faculty console connected to the shared application store, featuring KPI metrics (`Open Reports`, `High Urgency`, `Active Suspensions`, `Verified Handovers`), filterable conduct reports, Wrong-OTP flags, and a chronological audit log table.
- **2-Month Suspensions & Auto-Restoration:** Suspending an account removes the user's active listings, clears pending/locked queue spots, unlocks affected buyers, and enforces a 2-month access ban with automatic restoration on expiry.
- **Campus Gear Advisor & Urgency Triage (`src/services/aiService.js`):**
  - `askAssistant`: Branch (`CSE`–`Mechanical`) and year (`1st`–`4th`) bundle checklist matcher against live gender-scoped inventory, paired with rule-based academic Q&A.
  - `classifyReportUrgency`: Automatically tags safety/conduct reports referencing ragging, threats, harassment, coercion, or violence as `HIGH` urgency (`MEDIUM` otherwise).

---

## 3. Architecture & Folder Structure

The frontend maintains strict separation of concerns across UI views, React Context state, business-rule services, and persistence:

```text
NECxchange/
├── README.md                              # Root project documentation & setup guide
├── vercel.json                            # Root Vercel build & SPA rewrite configuration
├── .gitignore
└── frontend/
    ├── index.html                         # Font imports (Source Serif 4, Inter, JetBrains Mono)
    ├── package.json                       # React 18, Vite 5, Tailwind CSS, React Router v6, Lucide
    ├── tailwind.config.js                 # Institutional theme palette & typography tokens
    ├── vite.config.js
    ├── vercel.json                        # Subfolder Vercel SPA rewrite configuration
    └── src/
        ├── App.jsx                        # BrowserRouter route table & auth guards
        ├── main.jsx                       # Application bootstrap
        ├── index.css                      # Global styles, paper texture & card surfaces
        ├── data/
        │   └── seed.js                    # Deterministic campus users, listings, queues, OTPs & reports
        ├── lib/
        │   ├── constants.js               # Branches, years, categories, meet-up spots, limits & demo PIN
        │   ├── format.js                  # Currency, date/countdown formatting & ID normalization
        │   ├── image.js                   # Canvas photo compression (<= 300 KB) & sample SVG assets
        │   └── validation.js              # Form & input validation rules
        ├── services/                      # Modular async business-logic layer ({ ok, data, error })
        │   ├── index.js                   # Service barrel exports
        │   ├── storage.js                 # Single localStorage persistence adapter (swap point)
        │   ├── cryptoService.js           # Deterministic SHA-256 hashing & 4-digit OTP generation
        │   ├── authService.js             # Sign-up, login, SHA-256 verification, reset OTP & Admin PIN
        │   ├── listingService.js          # Listing creation, gender filtering, privacy & user history
        │   ├── queueService.js            # FIFO request queue, #1 lock, no-show fallback & OTP verification
        │   ├── reportService.js           # Safety reporting, 2-month suspensions, flags & impact stats
        │   ├── aiService.js               # Campus Gear Advisor & report urgency classifier (API-ready)
        │   └── demoService.js             # Prototype dataset reset helper
        ├── state/
        │   └── AppContext.jsx             # React Context store (communicates solely via src/services/)
        └── ui/
            ├── components/                # Shared accessible primitives (AppShell, AdminShell, Badge, ListingCard, OtpBanner, ReportModal, etc.)
            └── screens/                   # Welcome, Login, SignUp, ForgotPasskey, Hub, Browse, Sell, ItemDetail, History, Assistant & AdminPortal
```

### Cloud & Live Backend Readiness
- **Single Storage Adapter (`frontend/src/services/storage.js`):** No UI component or React Context file calls `localStorage` directly. Every read/write goes through `src/services/`, making migration to **Supabase**, **Firebase**, or a **REST API** a drop-in service replacement.
- **SMS OTP & LLM Proxy Integration:** `sendOtp`, `requestOtpForReset`, `askAssistant`, and `classifyReportUrgency` return standardized async `{ ok, data, error }` contracts ready to connect to Twilio/MSG91 or a Gemini/LLM backend proxy without altering any React components.

---

## 4. Setup, Installation & Build Instructions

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

### Production Build & Preview
```bash
# Inside NECxchange/frontend
npm run build
npm run preview
```
The optimized static bundle is generated in `frontend/dist/`.

### Vercel Deployment Notes
Root `vercel.json` is preconfigured to install and build from `frontend/` (`cd frontend && npm install && npm run build`), publish `frontend/dist`, and rewrite all client-side routes (`/(.*)`) to `/index.html` so deep links such as `/hub`, `/browse`, `/history`, `/assistant`, and `/admin` work cleanly on direct load or page refresh.

---

## 5. Demo Credentials & Portal Rules

### Portal Rules
- **Registration ID Format:** Exactly `12` uppercase alphanumeric characters (for example, `22NEC0000501` or `24NEC0004201`).
- **Hall Ticket Requirement:** Optional at sign-up, mandatory when `2nd–4th` year students post their first listing, and permanently locked once saved. `1st` year students can browse and request items using `Reg'd ID` only.
- **Active Queue Limit:** Up to `2` simultaneous active requests (`pending` or `locked`) per student.
- **OTP Lockout Rule:** Entering `3` incorrect handover OTPs moves the lock to buyer `#2`, flags the student in the Admin portal, and blocks new requests for `7` days.

### Prototype Demo Credentials
All seeded student accounts use the default demo passkey **`nec123`** (stored as a `SHA-256` hash) and can also be switched in one click from `/login`:

| Portal | Reg'd ID | Student | Year & Branch | Hall Ticket | Role Notes |
| --- | --- | --- | --- | --- | --- |
| Male | `22NEC0000501` | Karthik Reddy | 3rd Yr CSE | `22711A0501` | Senior Seller · Active OTP Handover |
| Male | `24NEC0004201` | Sai Charan | 1st Yr AIML | — | 1st-Year Buyer · Locked `#1` (Has OTP) |
| Male | `23NEC0000412` | Mahesh Babu K | 2nd Yr ECE | `23711A0412` | Senior Seller & Queue `#2` |
| Female | `21NEC0000405` | Divya Lakshmi | 4th Yr ECE | `21711A0405` | Senior Seller · Active OTP Handover |
| Female | `24NEC0004302` | Ananya Sharma | 1st Yr AI | — | 1st-Year Buyer · Locked `#1` (Has OTP) |

- **Faculty / Anti-Ragging Admin Portal (`/admin`):** Prototype PIN **`2026`**
- **Reset Sample Data:** Use **Reset Sample Data** on `/login` or in the `/admin` sidebar to restore the deterministic seed state at any time.
