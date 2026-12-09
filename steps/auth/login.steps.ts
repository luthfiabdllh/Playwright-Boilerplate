import { createBdd } from 'playwright-bdd';
import { test } from '../../fixtures';
import type { Role } from '../../support/api/backend';
import { env } from '../../support/env';
import { FakerHelper } from '../../support/faker.helper';

const { Given, When, Then } = createBdd(test);

Given('the user opens the login page', async ({ loginPage }) => {
  await loginPage.goto();
});

Given(
  'the user opens the login page to continue to {string}',
  async ({ loginPage }, next: string) => {
    await loginPage.goto(next);
  },
);

Given('a {string} account created by an admin', async ({ users, scenario }, role: string) => {
  scenario.user = await users.create({ role: role as Role });
});

// The `adminPage` fixture signs in (through the BFF) before the step runs.
Given('the user is signed in as the admin', async ({ adminPage, dashboardPage }) => {
  void adminPage;
  await dashboardPage.goto();
});

When('the user signs in with the admin credentials', async ({ loginPage }) => {
  await loginPage.login(env.admin.email, env.admin.password);
});

When('the user signs in with their credentials', async ({ loginPage, scenario }) => {
  const user = scenario.user;
  if (!user)
    throw new Error('No user in this scenario: add a "... account created by an admin" step');
  await loginPage.login(user.email, user.password);
});

When('the user signs in with an unknown email', async ({ loginPage }) => {
  await loginPage.login(FakerHelper.email(), FakerHelper.password());
});

When('the user submits the login form empty', async ({ loginPage }) => {
  await loginPage.submit();
});

When('the user signs out', async ({ dashboardPage }) => {
  await dashboardPage.logout();
});

Then('the user is on the dashboard', async ({ dashboardPage }) => {
  await dashboardPage.expectVisible();
});

Then('the user is on {string}', async ({ loginPage }, path: string) => {
  await loginPage.expectSignedInAt(new RegExp(`${path}$`));
});

Then('the user sees the login error {string}', async ({ loginPage }, message: string) => {
  await loginPage.expectFormError(message);
});

Then('the user sees required field validation messages', async ({ loginPage }) => {
  await loginPage.expectRequiredFieldErrors();
});

Then('the user can no longer open the dashboard', async ({ page, loginPage }) => {
  await page.goto('/dashboard');
  await loginPage.expectSignedInAt(/\/login/);
});
