import { createBdd } from 'playwright-bdd';
import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { FakerHelper } from '../../support/faker.helper';
import { waitForHydration } from '../../support/hydration';
import { signInBrowser } from '../../support/session';
import { TotpDevice } from '../../support/totp';
import { scenarioUser } from '../common.steps';

const { Given, When, Then } = createBdd(test);

Given('the user opens their profile', async ({ profilePage }) => {
  await profilePage.goto();
});

// ─── Personal information ──────────────────────────────────────────────────

When('the user changes their name', async ({ profilePage, scenario }) => {
  const user = scenarioUser(scenario);
  user.name = FakerHelper.fullName();
  await profilePage.rename(user.name);
});

Then('the new name is kept after a reload', async ({ page, profilePage, scenario }) => {
  await page.reload();
  await waitForHydration(page);
  await expect(profilePage.nameInput).toHaveValue(scenarioUser(scenario).name);
});

Then(
  "the profile shows the user's email address as read-only",
  async ({ profilePage, scenario }) => {
    await expect(profilePage.emailInput).toHaveValue(scenarioUser(scenario).email);
    await expect(profilePage.emailInput).toBeDisabled();
  },
);

// ─── Two-factor authentication ─────────────────────────────────────────────

When(
  'the user turns on two-factor authentication',
  async ({ profilePage, twoFactorPage, scenario }) => {
    const user = scenarioUser(scenario);
    await profilePage.enableMfaButton.click();
    user.device = new TotpDevice(await twoFactorPage.readSecret());
    user.recoveryCodes = await twoFactorPage.completeSetup(user.device);
  },
);

When('the user turns off two-factor authentication', async ({ profilePage, scenario }) => {
  const user = scenarioUser(scenario);
  if (!user.device) throw new Error('The scenario user has no 2FA device');
  await profilePage.turnOffMfa(user.password, await user.device.code());
});

Then(
  'two-factor authentication is {string}',
  async ({ profilePage, twoFactorPage }, status: string) => {
    // Leave the one-time recovery codes view first, if it is open
    if (await twoFactorPage.recoveryCodesDone.isVisible()) {
      await twoFactorPage.recoveryCodesDone.click();
    }
    await profilePage.expectMfaStatus(status as 'On' | 'Off');
  },
);

// ─── Sessions ──────────────────────────────────────────────────────────────

Given('the user is also signed in on another device', async ({ otherDevice, scenario }) => {
  const page = await otherDevice();
  await signInBrowser(page, scenarioUser(scenario));
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/profile/);
  scenario.otherPage = page;
});

When('the user changes their password', async ({ profilePage, scenario }) => {
  const user = scenarioUser(scenario);
  const next = FakerHelper.password();
  await profilePage.changePassword(user.password, next);
  user.password = next;
});

Then('the other device is signed out', async ({ scenario }) => {
  const page = scenario.otherPage as Page;
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login/);
});

Then('the user is still signed in', async ({ page, profilePage }) => {
  await page.reload();
  await expect(profilePage.nameInput).toBeVisible();
  await expect(page).toHaveURL(/\/profile/);
});
