import { test as base } from 'playwright-bdd';
import type { Page } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { env } from '../support/env';

export type AppFixtures = {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  /** A page signed in as the bootstrap admin. */
  adminPage: Page;
};

/**
 * Fixtures shared by all steps. Extends `playwright-bdd` (required by v8+);
 * step files get them through `createBdd(test)`.
 */
export const test = base.extend<AppFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  adminPage: async ({ page, loginPage }, use) => {
    await loginPage.goto();
    await loginPage.login(env.admin.email, env.admin.password);
    await loginPage.expectSignedInAt();
    await use(page);
  },
});

export { expect } from '@playwright/test';
