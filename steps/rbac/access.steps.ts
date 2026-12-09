import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';
import { env } from '../../support/env';
import { scenarioUser } from '../common.steps';
import type { TestUser } from '../../support/factories/users';

const { Given, When, Then } = createBdd(test);

When('the user opens the users page', async ({ usersPage }) => {
  await usersPage.goto();
});

When('the user opens the audit log', async ({ auditLogPage }) => {
  await auditLogPage.goto();
});

Then('the users page is available', async ({ usersPage }) => {
  await expect(usersPage.heading).toBeVisible();
  await expect(usersPage.rows.first()).toBeVisible();
});

Then('the users page is denied', async ({ usersPage }) => {
  await expect(usersPage.accessDenied).toBeVisible();
  await expect(usersPage.rows).toHaveCount(0);
});

Then('the audit log is available', async ({ auditLogPage }) => {
  await expect(auditLogPage.heading).toBeVisible();
});

Then('the audit log is denied', async ({ auditLogPage }) => {
  await expect(auditLogPage.accessDenied).toBeVisible();
  await expect(auditLogPage.rows).toHaveCount(0);
});

const sidebarLink = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('link', { name, exact: true });

Then('the sidebar shows {string} and {string}', async ({ page }, first: string, second: string) => {
  await expect(sidebarLink(page, first)).toBeVisible();
  await expect(sidebarLink(page, second)).toBeVisible();
});

Then(
  'the sidebar shows {string} but not {string}',
  async ({ page }, shown: string, hidden: string) => {
    await expect(sidebarLink(page, shown)).toBeVisible();
    await expect(sidebarLink(page, hidden)).toHaveCount(0);
  },
);

Then(
  'the sidebar shows neither {string} nor {string}',
  async ({ page }, first: string, second: string) => {
    await expect(sidebarLink(page, first)).toHaveCount(0);
    await expect(sidebarLink(page, second)).toHaveCount(0);
  },
);

// ─── Moderator ─────────────────────────────────────────────────────────────

Given('a {string} account that is signed in', async ({ users, signIn, scenario }, role: string) => {
  const actor = await users.create({ role: role as TestUser['role'] });
  scenario.actor = actor;
  await signIn(actor);
});

When(
  "the moderator opens the users page and searches for the user's email",
  async ({ usersPage, scenario }) => {
    await usersPage.goto();
    await usersPage.search(scenarioUser(scenario).email);
  },
);

Then(
  'the {string} and {string} buttons are hidden',
  async ({ usersPage }, first: string, second: string) => {
    await expect(usersPage.heading).toBeVisible();
    await expect(usersPage.page.getByRole('button', { name: first, exact: true })).toHaveCount(0);
    await expect(usersPage.page.getByRole('button', { name: second, exact: true })).toHaveCount(0);
  },
);

Then(
  'the row actions are {string} and {string} only',
  async ({ usersPage, scenario }, first: string, second: string) => {
    await usersPage
      .row(scenarioUser(scenario).email)
      .getByRole('button', { name: 'Actions' })
      .click();
    await expect(usersPage.rowActions()).toHaveText([first, second]);
    await usersPage.page.keyboard.press('Escape');
  },
);

// ─── BFF ───────────────────────────────────────────────────────────────────

Then('the users API answers 403 to the user', async ({ page }) => {
  const headers = { Origin: new URL(env.baseUrl).origin };
  expect((await page.request.get('/api/users')).status()).toBe(403);
  expect((await page.request.get('/api/audit-logs')).status()).toBe(403);
  const create = await page.request.post('/api/users', {
    data: { name: 'Nope', email: 'nope@example.test', role: 'admin' },
    headers,
  });
  expect(create.status()).toBe(403);
});
