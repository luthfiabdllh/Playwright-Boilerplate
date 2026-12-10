# 🎭 Playwright Boilerplate — E2E regression untuk next-boilerplate + nest-boilerplate

Suite regresi end-to-end (BDD) untuk pasangan template **next-boilerplate** (UI + BFF) dan **nest-boilerplate** (API). Smoke test cepat tetap ada di `next-boilerplate/e2e/` (gate setiap PR); repo ini berisi alur bisnis lengkap dan dijalankan ke **lokal** atau **staging** (nightly, setelah deploy, atau manual).

> Konfigurasi lintas repo, syarat staging, dan alur upgrade: `nest-boilerplate/docs/orkestrasi.md`.

- **[Playwright](https://playwright.dev/) 1.65** — versi sama dengan next-boilerplate (satu set browser)
- **[playwright-bdd](https://github.com/vitalets/playwright-bdd) 9** — skenario Gherkin (bahasa Inggris)
- **[@faker-js/faker](https://fakerjs.dev/)** — data unik per skenario (`e2e+<uuid>@example.test`)
- **Zod + dotenv** — env tervalidasi di `support/env.ts`
- **otpauth** — authenticator tiruan untuk skenario 2FA
- **ESLint (eslint-plugin-playwright) + Prettier + tsc**, husky + lint-staged + commitlint (Conventional Commits)

---

## 🗺️ Cakupan

| Area      | Feature                       | Isi                                                                                                                 |
| --------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Auth      | `auth/login.feature`          | Login sukses, `?next=`, kredensial salah, field kosong, logout, user buatan admin                                   |
|           | `auth/two-factor.feature`     | Kode authenticator, recovery code, kode salah (sisa percobaan), remember device, setup wajib (`MFA_REQUIRED_ROLES`) |
|           | `auth/lockout.feature`        | Akun terkunci setelah password salah berulang                                                                       |
|           | `auth/registration.feature`   | Daftar → login ditolak sebelum verifikasi → link email → login                                                      |
|           | `auth/password-reset.feature` | Lupa password → link email → password baru; email tak terdaftar mendapat jawaban yang sama                          |
| Profile   | `profile/profile.feature`     | Ubah nama, email read-only                                                                                          |
|           | `profile/security.feature`    | Aktif/nonaktif 2FA dari profil, ganti password mengeluarkan perangkat lain                                          |
| Users     | `users/manage-users.feature`  | Buat (email setup), cari, ganti role, nonaktifkan, hapus                                                            |
|           | `users/invitations.feature`   | Undang → terima via email → login dengan role undangan; undangan dicabut tidak bisa dipakai                         |
|           | `users/reset-2fa.feature`     | Admin mereset 2FA user                                                                                              |
|           | `users/concurrency.feature`   | Dua tab mengedit user yang sama → simpanan kedua ditolak (409)                                                      |
| RBAC      | `rbac/access.feature`         | Halaman & menu per role, aksi moderator, BFF menolak (403)                                                          |
| Audit log | `audit/audit-log.feature`     | Perubahan tercatat, filter action, "Load more"                                                                      |

Di luar cakupan: login Google sungguhan (butuh akun Google).

---

## 📁 Struktur Proyek

```
features/<domain>/*.feature   Skenario Gherkin
steps/<domain>/*.steps.ts     Step definitions (pakai fixture); steps/common.steps.ts untuk step bersama
pages/*.ts                    Page Object Models — selektor dari kontrak Next
fixtures/index.ts             Semua fixture (page object, data, sesi)
support/
  env.ts                      Satu-satunya pembaca .env (divalidasi Zod)
  api/backend.ts              Klien API Nest untuk menyiapkan/membersihkan data
  factories/users.ts          Factory user nyata (+ cleanup)
  mail/mailpit.ts             Membaca email & token dari Mailpit
  session.ts                  Login lewat BFF tanpa UI
  totp.ts                     Authenticator tiruan (TOTP)
  hydration.ts                Menunggu React selesai hydrate
  faker.helper.ts             Data acak unik
.features-gen/                [auto-generated oleh bddgen] jangan diedit / di-commit
```

Alur BDD: `features/*.feature` →(`bddgen`)→ `.features-gen/*.spec.js` →(`playwright test`)→ `steps/` → `pages/` + `support/`.

---

## ⚙️ Setup lokal

Prasyarat: Node 22 (`nvm use`), Docker, dan ketiga repo bersebelahan.

### Cara cepat: satu perintah (`stack.yml`)

Build production kedua app dari folder saudara + PostgreSQL + Mailpit, dengan env E2E yang sudah cocok (admin hasil seed, throttle dilonggarkan, SMTP ke Mailpit, `TRUST_PROXY`):

```bash
npm install && PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium
cp .env.example .env
npm run stack:keys     # sekali: kunci JWT + enkripsi → .stack.env (gitignored)
npm run stack:up       # build ../nest-boilerplate + ../next-boilerplate (pertama ±5 menit)
npm test
npm run stack:down     # hentikan + hapus data
```

- Lokasi lain: `NEST_DIR=... NEXT_DIR=... npm run stack:up`. Image rilis (GHCR) tanpa build: lihat komentar di `stack.yml`.
- Port sama dengan development lokal (3000, 4000, 8025): hentikan `npm run dev`, `npm run start:dev`, dan docker compose nest-boilerplate dulu.
- `npm run stack:logs` untuk log; `curl localhost:3000/api/health` dan `curl localhost:4000/health/live` menampilkan versi.

### Manual (mode development, untuk debugging)

**1. Backend — nest-boilerplate** (Node 24)

```bash
docker compose up -d            # postgres + mailpit
npm run db:migrate && npm run db:seed   # admin@example.com / change-me-please
npm run start:dev               # http://localhost:4000
```

Tambahkan ke `.env` nest-boilerplate (lokal/staging saja, **jangan** di production):

```env
MAIL_TRANSPORT=smtp
SMTP_URL=smtp://localhost:1025
# Suite login berkali-kali dari satu mesin
THROTTLE_LIMIT=10000
THROTTLE_AUTH_LIMIT=1000
THROTTLE_EMAIL_LIMIT=1000
THROTTLE_REFRESH_LIMIT=1000
# BFF lokal meneruskan IP browser
TRUST_PROXY=127.0.0.1,::1,::ffff:127.0.0.1
```

**2. Frontend — next-boilerplate** (Node 22): `.env.local` mengarah ke Nest lokal (`BACKEND_API_URL`, `JWT_JWKS_URL`, lihat README-nya), lalu `npm run dev`.

**3. Repo ini**

```bash
npm install
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium
cp .env.example .env
npm test
```

| Variabel                                                  | Keterangan                                                                                                                                                                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`                                                | URL app Next (default `http://localhost:3000`)                                                                                                                                                                        |
| `API_URL`                                                 | API Nest termasuk versi (default `http://localhost:4000/v1`) — untuk menyiapkan data                                                                                                                                  |
| `MAILPIT_URL` (+ `MAILPIT_USERNAME` / `MAILPIT_PASSWORD`) | Mailpit yang menerima email backend (default `http://localhost:8025`)                                                                                                                                                 |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`                          | Admin bootstrap hasil seed Nest. Hanya untuk menyiapkan data — test tidak boleh mengubah akun ini                                                                                                                     |
| `ADMIN_TOTP_SECRET`                                       | Hanya bila admin wajib 2FA: global setup login sekali dengan kode + "remember device", lalu semua login admin memakai token itu (tidak ada bentrok kode antar worker)                                                 |
| `E2E_ALLOWED_HOSTS`                                       | Host yang boleh disentuh suite (default `localhost,127.0.0.1,::1`; `*.domain` untuk subdomain). Suite **menolak berjalan** bila `BASE_URL`/`API_URL`/`MAILPIT_URL` di luar daftar — jangan pernah isi host production |
| `DEFAULT_TIMEOUT`                                         | Timeout assertion & aksi (ms, default 10000)                                                                                                                                                                          |

Kredensial divalidasi saat test berjalan; `bddgen`, lint, dan typecheck tidak butuh `.env`.

---

## 🚀 Menjalankan Test

| Command                                                         | Deskripsi                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `npm test`                                                      | Generate + jalankan semua skenario                                              |
| `npm run test:smoke`                                            | Hanya `@smoke`                                                                  |
| `npx playwright test --grep "@users\|@rbac"`                    | Pilih tag (jalankan `npx bddgen` dulu bila feature berubah)                     |
| `npm run test:headed` / `test:ui` / `test:debug`                | Browser terlihat / UI mode / debug                                              |
| `npm run report`                                                | Laporan HTML Playwright (`cucumber-report/index.html` untuk laporan Cucumber)   |
| `npm run lint` / `format` / `typecheck`                         | Kualitas kode (`typecheck` juga menjalankan `bddgen`: step yang hilang = gagal) |
| `npm run steps:unused`                                          | Daftar step definition yang tidak dipakai                                       |
| `npm run stack:keys` / `stack:up` / `stack:down` / `stack:logs` | Stack lengkap di Docker (lihat Setup lokal)                                     |

**Tag:** `@smoke` (alur kritis, cepat), `@regression` (lainnya), `@email` (butuh Mailpit), `@mfa`, `@slow`, plus tag domain (`@auth`, `@users`, `@rbac`, `@audit`, `@profile`, ...).

Skenario yang bergantung konfigurasi backend men-skip dirinya sendiri dengan alasan jelas: `@mfa-required` (butuh `MFA_REQUIRED_ROLES`), `@registration` (butuh `REGISTRATION_MODE=open`), dan langkah verifikasi email (butuh `EMAIL_VERIFICATION_REQUIRED=true`).

Laporan: `playwright-report/` (screenshot, video & trace saat gagal), `cucumber-report/index.html`, dan `test-results/junit.xml` di CI.

---

## ✍️ Menulis Test Baru

### 1. Skenario (`features/<domain>/<nama>.feature`)

```gherkin
@products
Feature: Products

  @smoke
  Scenario: An admin sees a product they created
    Given an admin is signed in
    And a product created through the API
    When the admin opens the products page
    Then the product is listed
```

Pakai ulang step yang ada (`a "user" account created by an admin`, `the user is signed in`, `an admin is signed in`, ...) — `npm run steps:unused` dan `steps/common.steps.ts` membantu menemukannya.

### 2. Page Object (`pages/ProductsPage.ts`)

Selektor diambil dari **kontrak selektor** di `next-boilerplate/AGENTS.md` (id, label, `data-testid`). Butuh selektor baru? Tambahkan di Next + tabel kontraknya dulu — jangan pakai class CSS.

```typescript
import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

export class ProductsPage {
  readonly rows: Locator;

  constructor(readonly page: Page) {
    this.rows = page.getByTestId('product-row');
  }

  async goto() {
    await gotoHydrated(this.page, '/products');
    await expect(this.page.getByRole('heading', { name: 'Products', level: 1 })).toBeVisible();
  }
}
```

Daftarkan di `fixtures/index.ts` (`productsPage: async ({ page }, use) => { await use(new ProductsPage(page)); }`). Data lewat API: tambahkan method di `support/api/backend.ts` dan bersihkan di teardown fixture (contoh: `UserFactory`).

### 3. Step definitions (`steps/<domain>/<nama>.steps.ts`)

```typescript
import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';

const { When, Then } = createBdd(test);

When('the admin opens the products page', async ({ productsPage }) => {
  await productsPage.goto();
});

Then('the product is listed', async ({ productsPage, scenario }) => {
  await expect(productsPage.rows.filter({ hasText: String(scenario.productName) })).toBeVisible();
});
```

---

## 🧰 Fixture & data test

| Fixture                                      | Kegunaan                                                                                                                                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                                      | `await users.create({ role: 'moderator', mfa: true })` → user nyata (dibuat admin via API, password diset dari email di Mailpit, 2FA opsional / otomatis bila role mewajibkan). Dihapus di akhir test |
| `signIn`                                     | `await signIn(user)` → login lewat BFF tanpa UI (cookie httpOnly masuk ke browser), menjawab 2FA bila user punya `device`                                                                             |
| `adminPage`                                  | Page yang sudah login sebagai admin bootstrap (lewat BFF)                                                                                                                                             |
| `otherDevice`                                | `const page = await otherDevice()` → sesi browser kedua (perangkat lain / invitee)                                                                                                                    |
| `mailbox`                                    | `await mailbox.waitForToken(email, /reset your/i, 'reset-password')` → token dari link di email                                                                                                       |
| `api` / `adminToken`                         | Klien API Nest (worker-scoped) untuk menyiapkan data lain                                                                                                                                             |
| `scenario`                                   | State per skenario yang dibagi antar step (mis. `scenario.user`)                                                                                                                                      |
| `loginPage`, `usersPage`, `profilePage`, ... | Page object                                                                                                                                                                                           |

`TestUser.device` adalah authenticator tiruan (`support/totp.ts`): `await user.device.code()` memberi kode TOTP yang belum pernah dipakai (backend menolak kode yang sama dua kali). Login lewat BFF memakai recovery code selama masih ada, agar kode TOTP tersisa untuk langkah UI.

Login lewat **form** hanya diuji di `features/auth/login.feature`; skenario lain memakai `signIn` / `adminPage` agar cepat.

---

## 🛠️ Aturan

- **Locator:** `getByRole` → `getByLabel` (`exact: true`) → `getByTestId` / id dari kontrak. Hindari class CSS & XPath.
- **Hydration:** navigasi penuh di page object pakai `gotoHydrated()` (atau `waitForHydration()` setelah `reload`) — Next menandai `<html data-hydrated="true">`; mengetik sebelum itu bisa merusak nilai input.
- **Menunggu:** assertion web-first (`await expect(x).toBeVisible()`); hal asinkron di backend (audit log via outbox, email) pakai `expect.poll` / `toPass`. Dilarang `waitForTimeout`, `networkidle`, `force: true` (dijaga ESLint).
- **Data:** setiap skenario membuat datanya sendiri dan membersihkannya, jadi skenario bisa paralel dan diulang. Jangan mengubah akun admin bootstrap.
- **Env:** hanya lewat `support/env.ts` (`env.baseUrl`, `env.apiUrl`, `env.admin`, ...).
- **Commit:** Conventional Commits (`test(users): ...`, `chore(deps): ...`), dijaga commitlint.

---

## 🤖 CI (GitHub Actions)

| Workflow  | Pemicu                                 | Isi                                                  |
| --------- | -------------------------------------- | ---------------------------------------------------- |
| `ci.yml`  | PR & push ke `main`                    | lint, format, typecheck (+ `bddgen`) — tanpa browser |
| `e2e.yml` | `repository_dispatch` `deploy-staging` | `@smoke` ke staging                                  |
|           | nightly 02:00 WIB                      | semua skenario                                       |
|           | manual (Actions → E2E → Run workflow)  | input `grep` (tag), `base_url`, `api_url`            |

Setiap run mencatat versi app yang diuji (`/api/health` & `/health/live`) di job summary. Kegagalan run otomatis membuka (atau menambah komentar pada) satu issue berlabel **`e2e-failure`** beserta versinya; run hijau berikutnya menutupnya. Laporan HTML/Cucumber/JUnit ada di artifact `e2e-reports` (14 hari).

**Settings → Secrets and variables → Actions:**

| Nama                                     | Jenis    | Isi                                                                                                              |
| ---------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`                               | Variable | URL Next staging                                                                                                 |
| `API_URL`                                | Variable | URL API Nest staging, termasuk `/v1`                                                                             |
| `MAILPIT_URL`                            | Variable | Mailpit staging (bisa diakses runner GitHub)                                                                     |
| `E2E_ALLOWED_HOSTS`                      | Variable | Host staging yang diizinkan (wajib), mis. `staging.example.com,api.staging.example.com,mail.staging.example.com` |
| `MAILPIT_USERNAME` / `MAILPIT_PASSWORD`  | Secret   | Basic auth Mailpit (opsional, disarankan)                                                                        |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | Secret   | Admin bootstrap staging                                                                                          |
| `E2E_ADMIN_TOTP_SECRET`                  | Secret   | Hanya bila admin wajib 2FA                                                                                       |

**Syarat staging:** email backend masuk ke Mailpit tersebut (`MAIL_TRANSPORT=smtp`, `SMTP_URL` ke Mailpit, `SMTP_STARTTLS=opportunistic` bila Mailpit tanpa TLS), batas `THROTTLE_*` dinaikkan seperti lokal, `TRUST_PROXY` berisi alamat BFF, dan admin bootstrap ada (`npm run db:seed`). Suite berjalan satu per satu per lingkungan (`concurrency: e2e`) karena memakai database & mailbox yang sama.

### Memicu E2E setelah deploy

Tambahkan di akhir pipeline deploy staging (repo next atau nest), dengan secret `E2E_DISPATCH_TOKEN` = fine-grained PAT untuk repo ini dengan izin **Contents: Read and write**:

```yaml
- name: Trigger E2E smoke
  env:
    GH_TOKEN: ${{ secrets.E2E_DISPATCH_TOKEN }}
  run: |
    gh api repos/<owner>/playwright-boilerplate/dispatches \
      -f event_type=deploy-staging \
      -f 'client_payload[base_url]=https://staging.example.com' \
      -f 'client_payload[api_url]=https://api.staging.example.com/v1'
```

`client_payload` opsional — tanpa itu dipakai variable `BASE_URL` / `API_URL`.

---

## 🧯 Troubleshooting

| Gejala                                                               | Penyebab & solusi                                                                                                       |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `Executable doesn't exist` di repo lain setelah `playwright install` | `playwright install` menghapus browser versi lain — pakai `PLAYWRIGHT_SKIP_BROWSER_GC=1`, atau samakan versi Playwright |
| Banyak test gagal acak, log Nest berisi `429` / `RATE_LIMITED`       | Batas `THROTTLE_*` backend belum dinaikkan untuk E2E                                                                    |
| Halaman tampil tapi menu/tombol admin hilang                         | `/auth/me` gagal (sering 429) — lihat baris di atas                                                                     |
| `No /reset-password link in "..."` / email tidak datang              | Backend tidak mengirim ke Mailpit (`MAIL_TRANSPORT`, `SMTP_URL`) atau `MAILPIT_URL` salah                               |
| Email tidak datang, log Nest: `doesn't offer STARTTLS` / dead letter | Mailpit tanpa TLS di host lain: set `SMTP_STARTTLS=opportunistic` di backend (sudah diset di `stack.yml`)               |
| Teks input tergabung / hilang saat mengetik                          | Page object tidak menunggu hydration — pakai `gotoHydrated()`                                                           |
| Skenario `@mfa-required` / `@registration` selalu di-skip            | Sesuai konfigurasi backend (`MFA_REQUIRED_ROLES`, `REGISTRATION_MODE`) — alasannya tertulis di laporan                  |

---

## 🗂️ Konvensi Penamaan

| Tipe             | Konvensi                               | Contoh                      |
| ---------------- | -------------------------------------- | --------------------------- |
| Feature file     | `features/<domain>/<nama>.feature`     | `users/invitations.feature` |
| Page Object      | `<Nama>Page.ts`                        | `UsersPage.ts`              |
| Step definitions | `steps/<domain>/<nama>.steps.ts`       | `users/users.steps.ts`      |
| Tag              | `@<domain>` + `@smoke` / `@regression` | `@users @smoke`             |
