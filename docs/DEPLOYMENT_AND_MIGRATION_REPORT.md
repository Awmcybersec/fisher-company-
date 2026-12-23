# Pre-Deployment Report: PostgreSQL Migration, Deployment Architecture & Android Progress

> **Live Status Summary (Honest Verification)**
> - **PostgreSQL Connection:** **Not connected yet.** No `DATABASE_URL` is configured in this workspace and no local PostgreSQL binary is installed. The PostgreSQL adapter (`server/postgresStore.ts`), schema (`docs/sql/001_initial_schema.sql`), migration utility (`scripts/migrate-to-postgres.ts`), and simulated-pool unit tests (`tests/postgres-adapter.test.ts`) are implemented and passing. A real managed PostgreSQL database (Supabase Postgres, Neon, RDS, or Cloud SQL) must be attached before running live SQL tests and production cutover.
> - **Android Native APK:** **Not compiled yet.** This web container has no Java/Gradle/Android SDK toolchain. The Kotlin + Jetpack Compose + Material 3 source project is scaffolded under `/android/` with the exact uploaded logo copied byte-for-byte into `drawable-nodpi/brand_logo.png`.

---

## 1. Phase 1 — PostgreSQL Integration & Migration Report

### Implemented Components
- **Shared Storage Contract:** `server/storeInterface.ts` (`IFisheriesStore`) — decouples all Express routes from the underlying storage engine.
- **PostgreSQL Storage Adapter:** `server/postgresStore.ts` (`PostgresFisheriesStore`) using `pg.Pool`:
  - Parameterized SQL queries (`$1, $2, ...`) everywhere — zero string-interpolated SQL.
  - Automatic SSL detection for Supabase / Neon / RDS (`DATABASE_SSL=true` override supported).
  - Atomic `BEGIN` / `COMMIT` / `ROLLBACK` transactions with `FOR UPDATE` row locking on stock deduction, order transitions, and payment verification.
  - Error mapping: `23505` (duplicate `tx_ref`, email, phone) → HTTP `409`; `23514` (payment gate or pricing CHECK) → HTTP `409`/`400`; `23503` (missing FK) → HTTP `400`.
  - Immutable `Object.freeze()` audit entries backed by the PostgreSQL `trg_payment_audit_logs_immutable` trigger.
- **Automatic Driver Selection:** `server/storeFactory.ts` connects to PostgreSQL automatically when `DATABASE_URL` is set, runs `SELECT 1` ping check, initializes `ADMIN_BOOTSTRAP_PASSCODE` if provided, and gracefully closes the pool on `SIGTERM`/`SIGINT`.
- **Schema Migration Runner:** `npm run db:migrate-schema` (`scripts/migrate-schema.ts`).
- **Safe Data Migration Utility:** `npm run db:migrate-data` (`scripts/migrate-to-postgres.ts`):
  - `--dry-run` audits `data/store.json` without touching a database.
  - Deterministic UUID mapping keeps every FK intact across retries.
  - Default mode excludes demo records (keeping only real records + admin); pass `--include-demo` only in staging.
  - Runs inside a single transaction and verifies target record counts across all 11 tables before `COMMIT` (otherwise rolls back).
- **Backup & Recovery Preserved:** Admin-only `GET /api/admin/backup` works identically on both `file_atomic` and `postgresql` drivers.

### Pre-Cutover Checklist
1. Provision a managed PostgreSQL database (Supabase PostgreSQL recommended — no Firebase required).
2. Set `DATABASE_URL` (and `DATABASE_SSL=true`) in your host's secret manager.
3. Run `npm run db:migrate-schema` to apply `docs/sql/001_initial_schema.sql`.
4. Run `npm run db:migrate-data -- --dry-run` to confirm zero integrity issues.
5. Run `npm run db:migrate-data` to migrate real records and verify matching table counts.
6. Set `ENABLE_DEMO_SEED=false` and `ADMIN_BOOTSTRAP_PASSCODE` (or claim once via UI).
7. Verify `GET /api/health/ready` returns `{"ok":true,"driver":"postgresql"}`.

---

## 2. Phase 2 — Production Deployment Architecture

```text
Android App (Kotlin/Compose)  ──┐
                                ├──► HTTPS / Reverse Proxy (TLS 1.3)
Web / PWA (React + Vite dist) ──┘          │
                                           ▼
                                  Node.js + Express API (Dockerfile, port 3000)
                                  • Security headers (HSTS, nosniff, DENY, CORP)
                                  • Strict CORS allowlist (CORS_ORIGIN)
                                  • Rate limiting (auth, admin-claim, payments, API)
                                  • Structured JSON request logs (no secrets/PINs)
                                  • /api/health & /api/health/ready probes
                                           │
                          ┌────────────────┴────────────────┐
                          ▼                                 ▼
              Managed PostgreSQL                  Object Storage (Prod)
         (Supabase / RDS / Neon + PITR)      (Supabase Storage / S3 / GCS)
           • Daily pg_dump backups           • Fish photos & EVC receipts
           • WAL PITR (RPO ≤ 15 min)         • Currently: data/uploads/
```

### Production Environment Variables (see `.env.example`)
| Variable | Required in Prod | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL / Supabase connection URI |
| `DATABASE_SSL` | Yes (`true`) | Enables TLS to managed Postgres |
| `DATABASE_POOL_MAX` | Optional (`10`) | Pool size per container |
| `ENABLE_DEMO_SEED` | Yes (`false`) | Disables demo accounts and demo-login |
| `ADMIN_BOOTSTRAP_PASSCODE` | First boot | Initial admin password (hashed with `scrypt`) |
| `CORS_ORIGIN` | Recommended | Comma-separated allowed web origins |
| `TRUST_PROXY` | Yes (`true`) | Accurate client IP behind Cloud Run / Railway / Nginx |
| `RATE_LIMIT_MAX` | Optional (`240`) | Requests per minute per IP on `/api` |
| `GEMINI_API_KEY` | Optional | Enables AI Match Insights, Smart Search & Market Summary |
| `DATA_DIR` | Optional | Local upload dir until object storage bucket is attached |

### Upload Storage Strategy
- Today, validated JPG/PNG/WebP uploads (max 3.5 MB) persist in `data/uploads/` with path-traversal protection and `X-Content-Type-Options: nosniff`.
- For multi-instance container deployments (Cloud Run / autoscaled Docker), swap `saveUploadImage()` to store objects in **Supabase Storage** or **S3/R2** and save the private/signed URL in `listings.image_url` and `payments.receipt_image_url`.

---

## 3. Phase 3 — Native Android App Implementation Progress (`/android/`)

### Completed Source Files
- **Gradle & Manifest:** `android/settings.gradle.kts`, `android/build.gradle.kts`, `android/app/build.gradle.kts`, `AndroidManifest.xml`, `res/xml/network_security_config.xml` (cleartext HTTP blocked).
- **Exact Company Logo:** Byte-for-byte copy of `AI_Fisheries_Marketplace_Logo_bdefab7d.png` at `android/app/src/main/res/drawable-nodpi/brand_logo.png`.
- **Localization:** Somali default (`values/strings.xml`, `values-so/strings.xml`) + English (`values-en/strings.xml`).
- **Theme:** `ui/theme/Theme.kt` (exact brand palette: `#073B5C`, `#087EAA`, `#20B8B0`, `#F4F8FA`).
- **Security & API Layer:**
  - `data/auth/TokenStore.kt` — `EncryptedSharedPreferences` (Android Keystore AES-256).
  - `data/api/FisheriesApi.kt` — Retrofit client with Bearer auth interceptor.
  - `data/model/Models.kt` — All 6 roles, USD/SOS pricing calculator, 10 order statuses, zero-PIN EVC payment DTOs, immutable audit log models.
- **Jetpack Compose Screens:**
  - `SplashScreen`, `LoginScreen`, `RegisterScreen` (blocks self-registration of `admin`).
  - `MarketplaceScreen`, `ProductDetailScreen` (live subtotal + delivery fee + total payable).
  - `OrdersScreen` (enforces server payment gate), `SubmitEvcPaymentScreen` (**zero PIN/OTP fields**), `AdminVerificationScreen` (mandatory note + audit log display).

### Next Steps to Compile APK (in Android Studio / CI)
1. Open `/android/` in Android Studio Ladybug+ (JDK 17, Android SDK 35).
2. Set `API_BASE_URL=https://<your-deployed-api>/` in `gradle.properties`.
3. Add remaining secondary screens (`Cart/Checkout`, `ListingForm`, `AI Matching`, `Messaging`, `Analytics`, `Settings`, `BusinessPaymentSettings`).
4. Run `./gradlew assembleDebug` (or signed `bundleRelease` for Play Store).
