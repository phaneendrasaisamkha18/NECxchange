# Campus Gear Exchange — NEC Nellore

Peer-to-peer academic gear marketplace, zero-rupee Donation Box, and Anti-Ragging Safety Portal built for **Narayana Engineering College (NEC), Nellore** (Theme 05: Full-Stack AI Apps, **UN SDG 12** — Responsible Consumption & Production).

This frontend prototype runs entirely in the browser on `localStorage` + deterministic seed data so every student, queue, OTP handover, AI, and Faculty Admin flow is clickable end-to-end with no backend required.

---

## Run Instructions

```bash
cd frontend
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

### Demo Credentials & Prototype Controls

- **Student Quick-Switch**: Available directly on `/login` for both Male and Female portals across 1st–4th year accounts.
- **Default Demo Passkey**: `nec123` (hashed with SHA-256).
- **Faculty / Anti-Ragging Admin Portal**: Navigate to `/admin` (or click **Admin Portal** in the header) and enter Prototype PIN **`2026`**.
- **Reset Sample Data**: Click **Reset Sample Data** on `/login` or in the `/admin` sidebar to restore all seed users, listings, FIFO queues, OTPs, flags, and reports.

---

## Folder Map

```text
src/
├── App.jsx                          # Route definitions & auth guards
├── main.jsx                         # React root mount
├── index.css                        # Design tokens & base utility classes
├── data/
│   └── seed.js                      # Deterministic seed data (Male/Female, 1st-4th yr, queues, reports, flags)
├── lib/
│   ├── constants.js                 # Branches, years, categories, meet-up spots, savings baselines, demo PIN
│   ├── format.js                    # Normalization, currency, dates, countdowns
│   ├── image.js                     # Client-side canvas image compressor (<= 300 KB) & SVG sample gear thumbnails
│   └── validation.js                # Inline form validation rules
├── services/                        # All business logic, SHA-256 hashing, gender scoping, & storage access
│   ├── index.js                     # Barrel export of all async { ok, data, error } services
│   ├── storage.js                   # localStorage adapter (single database swap point)
│   ├── cryptoService.js             # SHA-256 hashing & 4-digit OTP generator
│   ├── authService.js               # Accounts, passkey reset, suspension reconciliation, admin PIN
│   ├── listingService.js            # Listing creation, gender-scoped browsing, privacy redaction, history
│   ├── queueService.js              # FIFO requests, lock/no-show, OTP send/verify, 3-strike block
│   ├── reportService.js             # Safety reports, 2-month suspension, wrong-OTP flags, SDG 12 stats
│   ├── aiService.js                 # Rule-based AI Campus Assistant & report urgency classifier (API-ready)
│   └── demoService.js               # Sample dataset reset
├── state/
│   └── AppContext.jsx               # Central React Context store (calls services only; never touches localStorage)
└── ui/
    ├── components/                  # Shared accessible UI primitives (AppShell, AdminShell, Badge, Button, etc.)
    └── screens/                     # Student & Admin screens
```

---

## Service Function Reference

Every service function is `async` and returns `{ ok: boolean, data: object | null, error: string | null }`.

### Auth & Session (`src/services/authService.js`)

| Function             | Inputs                                                                                              | Output (`data`)                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `signUp`             | `{ regId, phone, passkey, fullName, gender, year, branch, block, classNo, section, hallTicketNo? }` | `{ user }` (blocks duplicate or suspended Reg'd ID / phone; hashes passkey with SHA-256) |
| `login`              | `{ regId, passkey }`                                                                                | `{ user }` (auto-restores expired 2-month bans; blocks active bans with end date)        |
| `logout`             | none                                                                                                | `{ loggedOut: true }`                                                                    |
| `getSessionUser`     | none                                                                                                | `{ user }` (`null` if signed out or suspended)                                           |
| `requestOtpForReset` | `{ regId, phone }`                                                                                  | `{ otp, expiresAt, regId }` (4-digit prototype reset OTP)                                |
| `verifyResetOtp`     | `{ regId, otp }`                                                                                    | `{ verified: true }`                                                                     |
| `resetPasskey`       | `{ regId, otp, newPasskey }`                                                                        | `{ updated: true }` (updates SHA-256 passkeyHash)                                        |
| `getDemoUsers`       | none                                                                                                | `{ users }`                                                                              |
| `quickSwitchUser`    | `userId`                                                                                            | `{ user }` (prototype one-tap demo switcher)                                             |
| `verifyAdminPin`     | `{ pin }`                                                                                           | `{ unlocked: true }` (checks prototype PIN `2026`)                                       |
| `getAdminSession`    | none                                                                                                | `{ unlocked: boolean }`                                                                  |
| `lockAdminSession`   | none                                                                                                | `{ unlocked: false }`                                                                    |

### Listings, Privacy & History (`src/services/listingService.js`)

| Function               | Inputs                                                                                                                                                                                                                   | Output (`data`)                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `createListing`        | `actorId, { itemName, category, description?, originalPrice?, price, mode, usage, photoDataUrl, sellerRegId, hallTicketNo, sellerName, sellerBlock, sellerClassNo, sellerSection, sellerPhone, meetUpSpot, meetUpTime }` | `{ listing, user }` (2nd-4th yr only; locks Hall Ticket on first save; `Donate` forces `price: 0`)               |
| `getListings`          | `actorId, { mode?, branch?, category?, status?, search? }`                                                                                                                                                               | `{ listings }` (enforces `sellerGender === actor.gender`; redacts seller phone & meet-up details)                |
| `getListingById`       | `actorId, listingId`                                                                                                                                                                                                     | `{ listing, queue, myActiveRequest, myRequests, reportableTarget, alreadyReported }`                             |
| `getMyHistory`         | `actorId`                                                                                                                                                                                                                | `{ myListings, myActiveListings, myCompletedSales, activeQueues, lockedMeetups, completedPurchases, myReports }` |
| `getNotifications`     | `actorId`                                                                                                                                                                                                                | `{ notifications }`                                                                                              |
| `markNotificationRead` | `actorId, notificationId`                                                                                                                                                                                                | `{ updated: true }`                                                                                              |

### FIFO Queue & OTP Handover (`src/services/queueService.js`)

| Function        | Inputs                                   | Output (`data`)                                                                                                                |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `requestItem`   | `actorId, { listingId, verificationId }` | `{ request, listing }` (gender-scoped, no self-request, max 2 active, 1st-yr Reg'd ID only, 7-day block check)                 |
| `cancelRequest` | `actorId, { requestId }`                 | `{ listing }` (frees slot; advances/reopens if request was locked)                                                             |
| `acceptRequest` | `actorId, { listingId, requestId }`      | `{ listing }` (locks item `"Fixed/Locked"` to strict FIFO `#1`)                                                                |
| `rejectNoShow`  | `actorId, { listingId }`                 | `{ listing }` (no penalty; passes lock to `#2` or reopens listing)                                                             |
| `sendOtp`       | `actorId, { listingId }`                 | `{ sent: true, expiresAt, listing }` (10-min 4-digit OTP sent to locked buyer)                                                 |
| `verifyOtp`     | `actorId, { listingId, otp }`            | `{ outcome: 'completed' \| 'blocked_and_reassigned', listing }` (3 wrong attempts -> 7-day block + Admin flag + advance queue) |

### Safety Reports, Admin & Stats (`src/services/reportService.js`)

| Function           | Inputs                                                    | Output (`data`)                                                                                                                                                          |
| ------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `submitReport`     | `actorId, { listingId, reportedUserId, reason, details }` | `{ report }` (allowed only for shared order/queue; duplicate-blocked; AI urgency tagged)                                                                                 |
| `suspendUser`      | `{ adminVerified, userId, reportId? }`                    | `{ user, suspendedUntil }` (2-month ban, removes active listings, drops queue spots, unlocks buyers)                                                                     |
| `resolveReport`    | `{ adminVerified, reportId }`                             | `{ report }`                                                                                                                                                             |
| `getReports`       | `{ adminVerified }`                                       | `{ reports }`                                                                                                                                                            |
| `getWrongOtpFlags` | `{ adminVerified }`                                       | `{ flags }`                                                                                                                                                              |
| `getStats`         | none                                                      | `{ stats }` (`itemsSold`, `itemsDonated`, `totalReused`, `moneySaved`, `activeListings`, `openReportsCount`, `highUrgencyOpenCount`, `wrongOtpFlagsCount`, `totalUsers`) |

### AI & Demo (`src/services/aiService.js`, `src/services/demoService.js`)

| Function                | Inputs                | Output (`data`)                                    |
| ----------------------- | --------------------- | -------------------------------------------------- |
| `classifyReportUrgency` | `{ reason, details }` | `{ urgency: 'High' \| 'Medium', matchedKeywords }` |
| `askAssistant`          | `actorId, { query }`  | `{ reply, matchedListings, suggestedChips }`       |
| `resetDemoData`         | none                  | `{ seeded: true }`                                 |

---

## Upgrading to Supabase / Firebase & Live AI API

1. **Database & Auth Swap (`src/services/storage.js` + `src/services/*.js`)**:
   - UI components in `src/ui/` and store state in `src/state/AppContext.jsx` never access `localStorage` directly; they only call async `{ ok, data, error }` functions from `src/services/`.
   - To move to **Supabase** or **Firebase**, replace `readDb`/`writeDb` in `src/services/storage.js` (or swap the table queries inside `authService.js`, `listingService.js`, `queueService.js`, and `reportService.js`) with async SDK/REST calls and Row-Level Security policies enforcing gender scoping (`seller_gender = auth.user.gender`) and privacy redaction (`meet_up_spot`, `seller_phone` visible only to `seller_id` or `locked_buyer_id`).
2. **Real SMS / OTP Delivery**:
   - Replace `generateFourDigitOtp()` + in-app notification banner in `sendOtp` and `requestOtpForReset` with an SMS gateway edge function (e.g., Twilio / MSG91) and store hashed OTPs server-side.
3. **Live AI API (`src/services/aiService.js`)**:
   - Replace the rule-based bodies inside `askAssistant` and `classifyReportUrgency` with `fetch('/api/ai/...')` calls to your backend LLM proxy (e.g., Gemini API). The function signatures and `{ ok, data, error }` return shapes stay identical, requiring zero UI changes.
