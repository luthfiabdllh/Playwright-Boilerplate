# 🎭 Playwright Boilerplate — E2E regression untuk next-boilerplate + nest-boilerplate

Suite regresi end-to-end (BDD) untuk pasangan template **next-boilerplate** (UI + BFF) dan **nest-boilerplate** (API). Smoke test cepat tetap ada di `next-boilerplate/e2e/`; repo ini berisi alur bisnis lengkap dan dijalankan ke lokal atau staging.

- **[Playwright](https://playwright.dev/) 1.65** — versi sama dengan next-boilerplate (satu set browser)
- **[playwright-bdd](https://github.com/vitalets/playwright-bdd) 9** — skenario Gherkin (bahasa Inggris)
- **[@faker-js/faker](https://fakerjs.dev/)** — data unik per skenario (`e2e+<uuid>@example.test`)
- **Zod + dotenv** — env tervalidasi di `support/env.ts`
- **ESLint (eslint-plugin-playwright) + Prettier + tsc**, husky + commitlint (Conventional Commits)

---

## 📁 Struktur Proyek

```
features/          Skenario Gherkin per domain (auth/, users/, ...)
steps/             Step definitions — pakai fixture, jangan `new XxxPage(page)`
pages/             Page Object Models (selektor dari kontrak Next)
fixtures/index.ts  Fixture bersama (loginPage, dashboardPage, adminPage, ...)
support/           env.ts (satu-satunya pembaca .env), faker.helper.ts
.features-gen/     [auto-generated oleh bddgen] jangan diedit / di-commit
```

---

## ⚙️ Setup

Prasyarat: Node 22 (`.nvmrc`), dan app yang diuji sudah jalan — lokal: `nest-boilerplate` (`docker compose up -d`, `npm run start:dev`, admin hasil `npm run db:seed`) + `next-boilerplate` (`npm run dev`).

```bash
npm install
npx playwright install chromium   # lihat catatan di bawah bila ada beberapa versi Playwright
cp .env.example .env
```

| Variabel                                                  | Keterangan                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `BASE_URL`                                                | URL app Next (default `http://localhost:3000`)                                                    |
| `API_URL`                                                 | API Nest termasuk versi (default `http://localhost:4000/v1`) — untuk menyiapkan data              |
| `MAILPIT_URL` (+ `MAILPIT_USERNAME` / `MAILPIT_PASSWORD`) | Mailpit yang menerima email backend (default `http://localhost:8025`)                             |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`                          | Admin bootstrap hasil seed Nest. Hanya untuk menyiapkan data — test tidak boleh mengubah akun ini |
| `ADMIN_TOTP_SECRET`                                       | Hanya bila admin wajib 2FA (`MFA_REQUIRED_ROLES=admin`)                                           |
| `DEFAULT_TIMEOUT`                                         | Timeout assertion & aksi (ms, default 10000)                                                      |

> **Backend untuk E2E:** suite login berkali-kali dari satu IP. Di `.env` nest-boilerplate set `THROTTLE_LIMIT=10000` (semua panggilan BFF datang dari IP server Next), `THROTTLE_AUTH_LIMIT=1000`, `THROTTLE_EMAIL_LIMIT=1000`, `THROTTLE_REFRESH_LIMIT=1000` (lokal/staging saja), dan email harus masuk ke Mailpit (`MAIL_TRANSPORT=smtp`, `SMTP_URL=smtp://localhost:1025`).

> Kredensial divalidasi saat test berjalan; `bddgen`, lint, dan typecheck tidak butuh `.env`.

> **Beberapa versi Playwright di satu mesin:** `playwright install` menghapus browser versi lain. Pakai `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium`.

---

## 🚀 Menjalankan Test

| Command                                          | Deskripsi                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| `npm test`                                       | Generate + jalankan semua skenario                                              |
| `npm run test:smoke`                             | Hanya `@smoke`                                                                  |
| `npm run test:headed` / `test:ui` / `test:debug` | Browser terlihat / UI mode / debug                                              |
| `npm run report`                                 | Laporan HTML Playwright (`cucumber-report/index.html` untuk laporan Cucumber)   |
| `npm run lint` / `format` / `typecheck`          | Kualitas kode (`typecheck` juga menjalankan `bddgen`: step yang hilang = gagal) |
| `npm run steps:unused`                           | Daftar step definition yang tidak dipakai                                       |

Tag: `@smoke` (alur kritis, cepat), `@regression` (lainnya), `@email` (butuh Mailpit), `@mfa`, plus tag domain (`@auth`, `@profile`, ...).

Skenario yang bergantung konfigurasi backend men-skip dirinya sendiri dengan alasan jelas: `@mfa-required` (butuh `MFA_REQUIRED_ROLES`), `@registration` (butuh `REGISTRATION_MODE=open`), dan langkah verifikasi email (butuh `EMAIL_VERIFICATION_REQUIRED=true`).

---

## 🔄 Alur BDD

```
features/*.feature   →(bddgen)→  .features-gen/*.spec.js  →(playwright)→  steps/*.steps.ts
                                                                                   ↓
                                                                          pages/*.ts (POM)
                                                                                   ↓
                                                                 support/env.ts + faker.helper.ts
```

1. **Tulis skenario** di `features/` dalam format Gherkin
2. **Jalankan `npm run generate`** → playwright-bdd menghasilkan spec files di `.features-gen/`
3. **Step definitions** di `steps/` dieksekusi oleh Playwright
4. **POM** di `pages/` mengenkapsulasi semua interaksi UI

---

## ✍️ Menulis Test Baru

### 1. Skenario (`features/<domain>/<nama>.feature`)

```gherkin
@users
Feature: Users list

  @smoke
  Scenario: Admin sees the users list
    Given the user is signed in as the admin
    When the user opens the users page
    Then the user sees the users table
```

### 2. Page Object (`pages/UsersPage.ts`)

Selektor diambil dari **kontrak selektor** di `next-boilerplate/AGENTS.md` (id, label, `data-testid`). Butuh selektor baru? Tambahkan di Next + tabel kontraknya dulu — jangan pakai class CSS.

```typescript
import { expect, type Locator, type Page } from '@playwright/test';

export class UsersPage {
  readonly rows: Locator;

  constructor(readonly page: Page) {
    this.rows = page.getByTestId('user-row');
  }

  async goto() {
    await this.page.goto('/users');
    await expect(this.page.getByRole('heading', { name: 'Users', level: 1 })).toBeVisible();
  }
}
```

Daftarkan sebagai fixture di `fixtures/index.ts` (`usersPage: async ({ page }, use) => use(new UsersPage(page))`).

### 3. Step definitions (`steps/<domain>/<nama>.steps.ts`)

```typescript
import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';

const { When, Then } = createBdd(test);

When('the user opens the users page', async ({ usersPage }) => {
  await usersPage.goto();
});

Then('the user sees the users table', async ({ usersPage }) => {
  await expect(usersPage.rows.first()).toBeVisible();
});
```

---

## 🧰 Fixture & data test

| Fixture                      | Kegunaan                                                                                                                                                                                           |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                      | `await users.create({ role: 'moderator', mfa: true })` → user nyata (dibuat admin via API, password diset dari email di Mailpit, 2FA opsional). Dihapus + email dibersihkan otomatis di akhir test |
| `signIn`                     | `await signIn(user)` → login lewat BFF tanpa UI (cookie httpOnly masuk ke browser), menjawab 2FA bila user punya `device`                                                                          |
| `adminPage`                  | Page yang sudah login sebagai admin bootstrap (lewat BFF)                                                                                                                                          |
| `mailbox`                    | `await mailbox.waitForToken(email, /reset your/i, 'reset-password')` → token dari link di email                                                                                                    |
| `api` / `adminToken`         | Klien API Nest (worker-scoped) untuk menyiapkan data lain                                                                                                                                          |
| `scenario`                   | State per skenario yang dibagi antar step (mis. `scenario.user`)                                                                                                                                   |
| `loginPage`, `dashboardPage` | Page object                                                                                                                                                                                        |

`TestUser.device` adalah authenticator tiruan (`support/totp.ts`): `await user.device.code()` memberi kode TOTP yang belum pernah dipakai (backend menolak kode yang sama dua kali).

Login lewat **form** hanya diuji di `features/auth/login.feature`; skenario lain memakai `signIn` / `adminPage` agar cepat.

## 🛠️ Aturan

- **Locator:** `getByRole` → `getByLabel` (`exact: true`) → `getByTestId` / id dari kontrak. Hindari class CSS & XPath.
- **Hydration:** navigasi penuh di page object pakai `gotoHydrated()` (atau `waitForHydration()` setelah `reload`) — Next menandai `<html data-hydrated="true">`; mengetik sebelum itu bisa merusak nilai input.
- **Menunggu:** pakai assertion web-first (`await expect(x).toBeVisible()`). Dilarang `waitForTimeout`, `networkidle`, `force: true` (dijaga ESLint).
- **Data:** setiap skenario membuat datanya sendiri (`FakerHelper`), jadi skenario bisa paralel. Jangan mengubah akun admin bootstrap.
- **Env:** hanya lewat `support/env.ts` (`env.baseUrl`, `env.admin`, `env.defaultTimeout`).

---

## 📊 Laporan Test

Setelah menjalankan test, buka laporan HTML:

```bash
npm run report
```

Laporan tersimpan di folder `playwright-report/` dan berisi:

- ✅ / ❌ Status setiap skenario
- 📸 Screenshot saat test gagal
- 🎥 Video recording saat test gagal
- 🔍 Trace viewer untuk debugging

---

## 🗂️ Konvensi Penamaan

| Tipe             | Konvensi          | Contoh                   |
| ---------------- | ----------------- | ------------------------ |
| Feature file     | `<modul>.feature` | `login.feature`          |
| Page Object      | `<Nama>Page.ts`   | `LoginPage.ts`           |
| Step definitions | `<nama>.steps.ts` | `login.steps.ts`         |
| Tag BDD          | `@<tag>`          | `@auth`, `@login-sukses` |
