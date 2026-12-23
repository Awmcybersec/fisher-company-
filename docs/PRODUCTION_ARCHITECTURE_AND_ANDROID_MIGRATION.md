# AI Fisheries Sales & Buyer Matching — Production Architecture & Android Migration Plan

This document covers the production architecture upgrade from the browser-local prototype to the server-backed API, database evaluation, PostgreSQL deployment/backup strategy, security controls, REST API contract, and native Android migration guide (**Kotlin + Jetpack Compose + Material 3**).

> **Honest Build Note:** Native Android APKs/AABs cannot be compiled inside this web workspace. This web/PWA application runs on Node.js + Express + React + Vite and shares a clean REST API designed to power a native Android client directly.

---

## 1. Current Architecture vs. Target Production Database

### Implemented Today (in this repository)
- **Backend API:** Node.js + Express (`/server.ts`, `/server/auth.ts`, `/server/db.ts`, `/server/routes.ts`).
- **Storage Adapter:** Server-side persistent **atomic JSON-file repository** (`DATA_DIR/store.json` using temp-file + `fs.renameSync` atomic replacement) with safe directory-confined file storage (`DATA_DIR/uploads/`).
- **PostgreSQL Production Migration:** Ready-to-run DDL in `/docs/sql/001_initial_schema.sql` with foreign keys, CHECK constraints, database-level payment gate, `UNIQUE(order_ref)`, `UNIQUE(upper(trim(tx_ref)))`, and an immutable `payment_audit_logs` trigger.

### Database Technology Evaluation

| Option | Financial Integrity & Audit Logs | Unique `tx_ref` & Payment Gate | Somali Connectivity & Ops | Verdict |
| --- | --- | --- | --- | --- |
| **PostgreSQL + Express API** | **Best** — ACID transactions, `CHECK` constraints, `BEFORE UPDATE OR DELETE` trigger blocking audit tampering | Native `UNIQUE INDEX` on `upper(trim(tx_ref))` + server transactions | Runs anywhere (self-hosted, Cloud SQL, Railway, Render, RDS, Supabase Postgres) | **Recommended** |
| **Supabase (Managed PostgreSQL)** | **Excellent** — standard PostgreSQL + Storage buckets + PITR backups | Same PostgreSQL constraints & triggers | Fast setup, built-in object storage for fish photos/receipts | **Recommended Managed Host** |
| **Firebase / Firestore** | Moderate — NoSQL requires careful security rules & Cloud Functions for atomic cross-doc uniqueness | No native case-insensitive unique index on `tx_ref` without extra lock docs | Good offline SDK, weaker for relational ledger/audit reporting | Not recommended for primary payment ledger |

**Recommendation:** Use **managed PostgreSQL (such as Supabase Postgres or Cloud SQL)** behind this Express API when deploying to production. Replace `FisheriesStore` in `/server/db.ts` with a `pg` / Drizzle repository implementing the exact same methods against `/docs/sql/001_initial_schema.sql`.

---

## 2. Security Controls Implemented

1. **Password Hashing:** `crypto.scrypt` with a 16-byte random per-user salt (`scrypt$<salt>$<hash>`) verified via `crypto.timingSafeEqual`. No plaintext passwords or weak hashes stored.
2. **Session Authentication:** Server-signed HMAC-SHA256 Bearer tokens (`SESSION_SECRET` env var with ephemeral `crypto.randomBytes(32)` fallback in dev). Tokens are held in **client memory only** (never `localStorage` or `sessionStorage`).
3. **Admin Bootstrap:** When `ADMIN_BOOTSTRAP_PASSCODE` is set on first boot, it is hashed directly into the admin account. When unset, the one-time `POST /api/auth/admin-claim` endpoint (and Login screen setup panel) lets the operator set the admin password once. Self-registration for `admin` is strictly blocked (`403`).
4. **Manual EVC Plus Payment Safety:**
   - **Zero EVC PIN/OTP/password fields** anywhere in the UI, database schema, or API. Any payment payload containing keys matching `pin`, `otp`, `password`, `passcode`, `cvv`, or `secret` is rejected with HTTP `400`.
   - **Global case-insensitive duplicate `txRef` prevention** returns HTTP `409`.
   - **Server-enforced payment verification gate** returns HTTP `409` if any user tries to transition an order to `processing`, `ready_for_delivery`, or `completed` before `paymentStatus === 'verified'`.
   - **Append-only immutable audit log** recording admin ID, name, previous/next status, amount, expected amount, currency, mandatory note, and timestamp.
5. **Upload Security:** Fish photos and EVC receipt screenshots accept only base64 JPG/PNG/WebP images up to 3.5 MB, written with random filenames strictly confined inside `DATA_DIR/uploads/` via `path.resolve` + trailing `path.sep` checks, served with `X-Content-Type-Options: nosniff`.
6. **Data Scoping & Sanitization:** `passwordHash` is never returned in API responses; `verificationCode` is returned only to the owning user; orders, payments, messages, notifications, and reports are scoped to the authenticated user (admins see all).
7. **Server-Side Pricing:** Order subtotals, delivery fees, and total payable amounts are always recomputed server-side from the stored listing (`pricePerKg`, `currency`, `deliveryFee`). Client-supplied totals are ignored.
8. **Environment Isolation:** Set `ENABLE_DEMO_SEED=false` in production to disable labeled demo seed data and `POST /api/auth/demo-login`.

---

## 3. Backup, Recovery & Operations Strategy

### Current File-Backed Store
- **Export Backup (Admin Only):** `GET /api/admin/backup` (available in Settings → *Export Backup JSON*) downloads a sanitized JSON snapshot of users, listings, requests, orders, payments, audit logs, settings, conversations, messages, and reports.
- **File Snapshots:** Back up `DATA_DIR/store.json` and `DATA_DIR/uploads/` nightly to encrypted object storage (S3/GCS/R2).

### Production PostgreSQL Targets
- **Daily logical backups:** `pg_dump --format=custom --no-owner "$DATABASE_URL" > fisheries-$(date +%F).dump`
- **Point-in-Time Recovery (PITR):** Enable WAL archiving on the managed PostgreSQL host.
- **Target RPO:** ≤ 15 minutes (with WAL archiving).
- **Target RTO:** ≤ 60 minutes (restore dump/PITR + verify `SELECT count(*) FROM payment_audit_logs;`).
- **Restore Drill:** Restore into staging monthly and confirm unique `tx_ref` index and `trg_payment_audit_logs_immutable` trigger are active.

---

## 4. REST API Contract Reference

All authenticated routes require `Authorization: Bearer <token>`.

| Method & Path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health check, Gemini config flag, and bootstrap status |
| `GET /api/auth/bootstrap-status` | Public | Checks `needsAdminClaim` and `demoEnabled` |
| `POST /api/auth/admin-claim` | Public (one-time) | Claims initial admin password when unclaimed (`409` once claimed) |
| `POST /api/auth/register` | Public | Register fisherman, supplier, trader, buyer, or restaurant_hotel (`admin` blocked with `403`) |
| `POST /api/auth/login` | Public | Email/phone + password login returning Bearer token |
| `POST /api/auth/demo-login` | Demo only | Switches to demo role when `ENABLE_DEMO_SEED=true` (`403` when disabled) |
| `POST /api/auth/request-reset` | Public | Issues time-limited password reset code |
| `POST /api/auth/reset-password` | Optional auth | Resets password using active session or valid reset code |
| `GET /api/auth/me` | Auth | Current authenticated profile |
| `PATCH /api/auth/profile` | Auth | Update own profile |
| `POST /api/auth/verify` | Auth | Verify account with code (or admin override) |
| `GET /api/state` | Optional auth | User-scoped marketplace snapshot |
| `POST /api/uploads` | Auth | Upload JPG/PNG/WebP image (max 3.5 MB) |
| `GET /api/uploads/:filename` | Public | Serve validated upload with `nosniff` |
| `POST /api/listings` | Seller/Admin | Create fish listing (USD/SOS, minOrderQtyKg, deliveryFee) |
| `PATCH /api/listings/:id` | Owner/Admin | Edit fish listing |
| `DELETE /api/listings/:id` | Owner/Admin | Delete listing & remove from carts |
| `POST /api/cart`, `PATCH /api/cart/:id`, `DELETE /api/cart/:id`, `DELETE /api/cart` | Auth | Per-user server-side shopping cart |
| `POST /api/checkout` | Auth | Converts cart into orders with server-computed pricing |
| `POST /api/orders` | Auth | Direct order from listing |
| `POST /api/orders/:id/transition` | Participant/Admin | Updates order status (blocks fulfillment until payment verified with `409`) |
| `POST /api/payments/submit` | Buyer/Admin | Submit EVC Plus sender phone, unique `txRef`, amount, optional receipt (`400` on PIN/OTP, `409` on duplicate `txRef`) |
| `POST /api/admin/payments/:id/review` | Admin | Manual verify/reject/refund with mandatory note + immutable audit log + stock deduction/restoration |
| `PATCH /api/admin/payment-settings` | Admin | Update official EVC receiving number, business name, instructions, SOS/USD rate |
| `POST /api/requests`, `PATCH /api/requests/:id`, `DELETE /api/requests/:id` | Auth | Buyer purchase requests |
| `POST /api/conversations`, `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/read` | Auth | Buyer-seller messaging |
| `POST /api/notifications/:id/read`, `POST /api/notifications/read-all` | Auth | Notification read state |
| `POST /api/reports` | Auth | Submit listing/user report |
| `PATCH /api/admin/reports/:id`, `POST /api/admin/users/:id/toggle-verified`, `PATCH /api/admin/users/:id/status`, `PATCH /api/admin/listings/:id/moderation` | Admin | Moderation controls |
| `GET /api/analytics` | Auth | Real-record marketplace metrics |
| `GET /api/admin/backup` | Admin | Export full sanitized backup JSON |
| `POST /api/admin/reset-demo` | Admin (demo only) | Reset demo dataset when `ENABLE_DEMO_SEED=true` |
| `POST /api/ai/match-insights`, `/api/ai/smart-search`, `/api/ai/market-summary` | Public/API | Gemini AI endpoints grounded in verified records |

---

## 5. Native Android Migration Plan (Kotlin + Jetpack Compose + Material 3)

### Recommended Stack
- **Language:** Kotlin 2.x
- **UI:** Jetpack Compose + Material 3 (`dynamicColor = false` to preserve exact brand palette)
- **Navigation:** Navigation Compose (type-safe routes)
- **Networking:** Retrofit 2 + OkHttp 4 + Kotlinx Serialization (pointing directly to `/api/*` with `Authorization: Bearer` interceptor)
- **Token Storage:** Android Keystore + `EncryptedSharedPreferences` (never plain `SharedPreferences`)
- **Images:** Coil 3 (loads `/api/uploads/*` and fish photos) + Android Photo Picker (`ActivityResultContracts.PickVisualMedia`)
- **Local Cache (optional read-only):** Room (for offline catalog browsing only; never authoritative for payment verification or stock)
- **Localization:** `res/values-so/strings.xml` (default Somali) and `res/values-en/strings.xml` (English)
- **Branding:** Copy the exact uploaded logo (`/public/assets/aistudio/AI_Fisheries_Marketplace_Logo_bdefab7d.png`) into `res/drawable-nodpi/brand_logo.png` and generate adaptive launcher icons without redrawing or distorting proportions.

### Brand Design Tokens (`Theme.kt`)
```kotlin
val DeepOcean = Color(0xFF073B5C)
val OceanBlue = Color(0xFF087EAA)
val FreshTeal = Color(0xFF20B8B0)
val SurfaceMist = Color(0xFFF4F8FA)
val BorderMist = Color(0xFFDCE6EC)
val MutedSlate = Color(0xFF4A6577)
```

### Package Architecture
```text
com.aifisheries.app
├── MainActivity.kt
├── data/
│   ├── api/FisheriesApi.kt         // Retrofit interface matching Section 4
│   ├── auth/TokenStore.kt          // EncryptedSharedPreferences Bearer token
│   ├── model/Models.kt             // Serializable DTOs mirroring /src/types.ts
│   └── repository/MarketplaceRepo.kt
├── ui/
│   ├── theme/Theme.kt              // Material 3 palette & typography
│   ├── navigation/AppNavGraph.kt   // Role-aware Compose navigation
│   ├── components/                 // BrandLogo, FishCard, StatusLabel, PriceBreakdown
│   └── screens/
│       ├── auth/                   // Splash, Onboarding, Login (+ Admin Claim), RoleSelect, Register
│       ├── home/                   // Home, Marketplace, ProductDetail, ListingForm
│       ├── cart/                   // Cart, Checkout
│       ├── payments/               // EvcInstructions, SubmitPayment (NO PIN/OTP!), PaymentStatus, AdminVerifyQueue, AuditHistory, PaymentSettings
│       ├── orders/                 // PurchaseRequests, Orders (10 statuses + payment gate)
│       ├── matching/               // AiMatchingScreen
│       ├── dashboards/             // SellerDashboard, BuyerDashboard, AdminDashboard
│       ├── profiles/               // UserProfile, SupplierProfile, BuyerProfile
│       ├── comms/                  // Messages, Notifications
│       └── settings/               // Analytics, Settings (SO/EN toggle + Admin backup)
```

### Screen-to-API Parity Checklist
- All **6 roles**: `fisherman`, `supplier`, `trader`, `buyer`, `restaurant_hotel`, `admin`
- Somali (`so`) default + English (`en`) runtime toggle
- Dynamic USD / SOS pricing, `minOrderQtyKg`, `deliveryFee`, `subtotal + deliveryFee = totalPayable`
- Manual EVC Plus verification instructions + unique `txRef` submission + optional receipt image upload (**zero PIN/OTP fields**)
- Admin verification queue + mandatory note + immutable audit log + stock deduction on `verified`
- Order status gate strictly enforced server-side (UI shows clear disabled message + server still returns `409` if bypassed)
