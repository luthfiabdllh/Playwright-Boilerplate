import { test as base } from 'playwright-bdd';
import { request as playwrightRequest, type BrowserContext, type Page } from '@playwright/test';
import {
  ForgotPasswordPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../pages/AuthLinkPages';
import { AuditLogPage } from '../pages/AuditLogPage';
import { DashboardPage } from '../pages/DashboardPage';
import { InviteDialog } from '../pages/InviteDialog';
import { LoginPage } from '../pages/LoginPage';
import { ProfilePage } from '../pages/ProfilePage';
import { TwoFactorPage } from '../pages/TwoFactorPage';
import { UsersPage } from '../pages/UsersPage';
import { BackendApi } from '../support/api/backend';
import { env } from '../support/env';
import { UserFactory, type TestUser } from '../support/factories/users';
import { Mailbox } from '../support/mail/mailpit';
import { signInBrowser, type Credentials } from '../support/session';
import { adminTrustedDevice } from '../support/admin-session';

/** Per-scenario state shared between steps (the BDD "world"). */
export interface ScenarioState {
  user?: TestUser;
  [key: string]: unknown;
}

export type WorkerFixtures = {
  api: BackendApi;
  /** Access token of the bootstrap admin, refreshed before it expires. */
  adminToken: () => Promise<string>;
};

export type AppFixtures = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  twoFactorPage: TwoFactorPage;
  registerPage: RegisterPage;
  forgotPasswordPage: ForgotPasswordPage;
  resetPasswordPage: ResetPasswordPage;
  verifyEmailPage: VerifyEmailPage;
  profilePage: ProfilePage;
  usersPage: UsersPage;
  inviteDialog: InviteDialog;
  auditLogPage: AuditLogPage;
  /** A second, independent browser session ("another device"), closed after the test. */
  otherDevice: () => Promise<Page>;
  mailbox: Mailbox;
  users: UserFactory;
  /** Signs the page in through the BFF (no UI). */
  signIn: (credentials: Credentials) => Promise<void>;
  /** A page signed in as the bootstrap admin. */
  adminPage: Page;
  scenario: ScenarioState;
};

const ADMIN_TOKEN_REUSE_MS = 10 * 60_000; // access tokens live 15 minutes

/**
 * Fixtures shared by all steps. Extends `playwright-bdd` (required by v8+);
 * step files get them through `createBdd(test)`.
 */
export const test = base.extend<AppFixtures, WorkerFixtures>({
  // ─── Worker scope: one API client and admin session per worker ─────────

  api: [
    async ({}, use) => {
      const context = await playwrightRequest.newContext();
      await use(new BackendApi(context));
      await context.dispose();
    },
    { scope: 'worker' },
  ],

  adminToken: [
    async ({ api }, use) => {
      const admin = env.admin;
      let cached: { token: string; at: number } | undefined;
      await use(async () => {
        if (!cached || Date.now() - cached.at > ADMIN_TOKEN_REUSE_MS) {
          // 2FA admin: the global setup's remembered device answers the code
          const token = await api.signIn(
            admin.email,
            admin.password,
            undefined,
            adminTrustedDevice(),
          );
          cached = { token, at: Date.now() };
        }
        return cached.token;
      });
    },
    { scope: 'worker' },
  ],

  // ─── Test scope ─────────────────────────────────────────────────────────

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  twoFactorPage: async ({ page }, use) => {
    await use(new TwoFactorPage(page));
  },

  registerPage: async ({ page }, use) => {
    await use(new RegisterPage(page));
  },

  forgotPasswordPage: async ({ page }, use) => {
    await use(new ForgotPasswordPage(page));
  },

  resetPasswordPage: async ({ page }, use) => {
    await use(new ResetPasswordPage(page));
  },

  verifyEmailPage: async ({ page }, use) => {
    await use(new VerifyEmailPage(page));
  },

  profilePage: async ({ page }, use) => {
    await use(new ProfilePage(page));
  },

  usersPage: async ({ page }, use) => {
    await use(new UsersPage(page));
  },

  inviteDialog: async ({ page }, use) => {
    await use(new InviteDialog(page));
  },

  auditLogPage: async ({ page }, use) => {
    await use(new AuditLogPage(page));
  },

  otherDevice: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext({ baseURL: env.baseUrl });
      contexts.push(context);
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },

  mailbox: async ({ request }, use) => {
    await use(new Mailbox(request));
  },

  users: async ({ api, mailbox, adminToken }, use) => {
    const factory = new UserFactory(api, mailbox, adminToken);
    await use(factory);
    await factory.cleanup();
  },

  signIn: async ({ page }, use) => {
    await use((credentials) => signInBrowser(page, credentials));
  },

  adminPage: async ({ page, signIn }, use) => {
    const admin = env.admin;
    const trustedDevice = adminTrustedDevice();
    if (trustedDevice) {
      // The BFF sends this cookie with the login: no 2FA code needed
      await page.context().addCookies([
        {
          name: 'trusted_device',
          value: trustedDevice,
          domain: new URL(env.baseUrl).hostname,
          path: '/api/auth',
          secure: new URL(env.baseUrl).protocol === 'https:',
          httpOnly: true,
          sameSite: 'Lax',
        },
      ]);
    }
    await signIn({ email: admin.email, password: admin.password });
    await use(page);
  },

  scenario: async ({}, use) => {
    await use({});
  },
});

export { expect } from '@playwright/test';
