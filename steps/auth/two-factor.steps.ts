import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';
import type { Role } from '../../support/api/backend';
import { TotpDevice } from '../../support/totp';
import { scenarioUser } from '../common.steps';

const { Given, When, Then } = createBdd(test);

const ROLES: Role[] = ['moderator', 'admin', 'user'];

Given(
  'an account whose role requires two-factor authentication',
  async ({ users, scenario, $test }) => {
    // MFA_REQUIRED_ROLES is backend configuration: find a role it covers.
    for (const role of ROLES) {
      const user = await users.create({ role, enrolRequiredMfa: false });
      if (user.mfaSetupPending) {
        scenario.user = user;
        return;
      }
    }
    $test.skip(true, 'No role requires 2FA on this backend (MFA_REQUIRED_ROLES is empty)');
  },
);

Then('the user is asked for a two-factor code', async ({ twoFactorPage }) => {
  await twoFactorPage.expectChallenge();
});

Then('the user is asked to set up two-factor authentication', async ({ page, twoFactorPage }) => {
  await expect(
    page.getByRole('heading', { name: 'Set up two-factor authentication' }),
  ).toBeVisible();
  await expect(twoFactorPage.secret).toBeVisible();
});

When('the user enters a code from their authenticator', async ({ twoFactorPage, scenario }) => {
  const device = scenarioUser(scenario).device;
  if (!device) throw new Error('The scenario user has no 2FA device');
  await twoFactorPage.enterCode(await device.code());
});

When(
  'the user enters a code from their authenticator and remembers this device',
  async ({ twoFactorPage, scenario }) => {
    const device = scenarioUser(scenario).device;
    if (!device) throw new Error('The scenario user has no 2FA device');
    await twoFactorPage.enterCode(await device.code(), { remember: true });
  },
);

When('the user enters one of their recovery codes', async ({ twoFactorPage, scenario }) => {
  const code = scenarioUser(scenario).recoveryCodes?.[0];
  if (!code) throw new Error('The scenario user has no recovery codes');
  await twoFactorPage.enterRecoveryCode(code);
});

When('the user enters a wrong two-factor code', async ({ twoFactorPage }) => {
  await twoFactorPage.enterCode('000000');
});

Then('the user sees the two-factor error {string}', async ({ twoFactorPage }, message: string) => {
  await expect(twoFactorPage.error).toContainText(message);
});

Then('the error tells how many attempts are left', async ({ twoFactorPage }) => {
  await expect(twoFactorPage.error).toContainText(/\d+ attempts? left/);
});

When(
  'the user sets up two-factor authentication with their authenticator',
  async ({ twoFactorPage, scenario }) => {
    const user = scenarioUser(scenario);
    user.device = new TotpDevice(await twoFactorPage.readSecret());
    user.recoveryCodes = await twoFactorPage.completeSetup(user.device);
  },
);

Then('the user sees their recovery codes', async ({ twoFactorPage, scenario }) => {
  await expect(twoFactorPage.recoveryCodes.getByRole('listitem')).toHaveCount(10);
  expect(scenarioUser(scenario).recoveryCodes).toHaveLength(10);
});

When('the user confirms they saved the recovery codes', async ({ twoFactorPage }) => {
  await twoFactorPage.recoveryCodesDone.click();
});
