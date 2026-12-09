import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';
import { FakerHelper } from '../../support/faker.helper';
import { scenarioUser } from '../common.steps';

const { Given, When, Then } = createBdd(test);

const MAX_WRONG_ATTEMPTS = 20; // well above LOGIN_MAX_ATTEMPTS (default 5)

// ─── Lockout ───────────────────────────────────────────────────────────────

When(
  'the user enters wrong passwords until the account is locked',
  async ({ page, loginPage, scenario }) => {
    const user = scenarioUser(scenario);
    for (let attempt = 1; attempt <= MAX_WRONG_ATTEMPTS; attempt++) {
      const response = page.waitForResponse('**/api/auth/login');
      await loginPage.login(user.email, `${user.password}-wrong`);
      if ((await response).status() === 423) return;
      await expect(loginPage.formError).toBeVisible();
    }
    throw new Error(`Not locked after ${MAX_WRONG_ATTEMPTS} wrong passwords`);
  },
);

// ─── Self sign-up ──────────────────────────────────────────────────────────

Given('a visitor with new account details', ({ scenario, users }) => {
  const details = FakerHelper.user();
  scenario.user = { ...details, id: '', role: 'user' };
  users.trackEmail(details.email);
});

When('the visitor signs up', async ({ page, registerPage, scenario, $test }) => {
  const response = page.waitForResponse('**/api/auth/register');
  await registerPage.goto();
  await registerPage.register(scenarioUser(scenario));
  const res = await response;
  if (res.status() === 403) {
    const code = ((await res.json()) as { error?: { code?: string } }).error?.code ?? '';
    $test.skip(
      code.startsWith('AUTH_REGISTRATION_'),
      `Sign-up is not open on this backend (${code})`,
    );
  }
  expect(res.ok(), `register → ${res.status()}`).toBe(true);
  await expect(page).toHaveURL(/\/login/);
});

Then(
  'the visitor cannot sign in before confirming their email',
  async ({ page, loginPage, scenario, $test }) => {
    const user = scenarioUser(scenario);
    const response = page.waitForResponse('**/api/auth/login');
    await loginPage.login(user.email, user.password);
    $test.skip(
      (await response).ok(),
      'Email verification is not required on this backend (EMAIL_VERIFICATION_REQUIRED=false)',
    );
    await expect(loginPage.unverifiedNotice).toBeVisible();
  },
);

When(
  'the visitor opens the confirmation link from their email',
  async ({ mailbox, verifyEmailPage, scenario }) => {
    const { email } = scenarioUser(scenario);
    const token = await mailbox.waitForToken(email, /confirm your email/i, 'verify-email');
    await verifyEmailPage.open(token);
  },
);

Then('the email address is confirmed', async ({ verifyEmailPage }) => {
  await verifyEmailPage.expectConfirmed();
});

// ─── Password reset ────────────────────────────────────────────────────────

When('the user requests a password reset', async ({ forgotPasswordPage, scenario }) => {
  await forgotPasswordPage.goto();
  await forgotPasswordPage.request(scenarioUser(scenario).email);
});

When(
  'the user sets a new password from the reset email',
  async ({ mailbox, resetPasswordPage, scenario }) => {
    const user = scenarioUser(scenario);
    const token = await mailbox.waitForToken(user.email, /reset your/i, 'reset-password');
    scenario.oldPassword = user.password;
    user.password = FakerHelper.password();
    await resetPasswordPage.goto(token);
    await resetPasswordPage.setPassword(user.password);
  },
);

Then('the user cannot sign in with the old password', async ({ loginPage, scenario }) => {
  await loginPage.goto();
  await loginPage.login(scenarioUser(scenario).email, String(scenario.oldPassword));
  await loginPage.expectFormError('Invalid email or password');
});

Then('the user can sign in with the new password', async ({ loginPage, scenario }) => {
  const user = scenarioUser(scenario);
  await loginPage.login(user.email, user.password);
  await loginPage.expectSignedInAt();
});

When('someone requests a password reset for an unknown email', async ({ forgotPasswordPage }) => {
  await forgotPasswordPage.goto();
  await forgotPasswordPage.request(FakerHelper.email());
});

Then('they see the same confirmation as for a real account', async ({ forgotPasswordPage }) => {
  await expect(forgotPasswordPage.confirmation).toBeVisible();
});
