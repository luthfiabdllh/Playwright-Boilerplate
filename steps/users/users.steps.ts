import { createBdd } from 'playwright-bdd';
import type { Page } from '@playwright/test';
import { expect, test, type ScenarioState } from '../../fixtures';
import { AcceptInvitePage } from '../../pages/AuthLinkPages';
import { LoginPage } from '../../pages/LoginPage';
import { ProfilePage } from '../../pages/ProfilePage';
import { UsersPage } from '../../pages/UsersPage';
import { FakerHelper } from '../../support/faker.helper';
import { waitForHydration } from '../../support/hydration';
import { scenarioUser } from '../common.steps';

const { Given, When, Then } = createBdd(test);

// ─── Navigation ────────────────────────────────────────────────────────────

// The `adminPage` fixture signs in (through the BFF) before the step runs.
Given('an admin is signed in', ({ adminPage }) => {
  void adminPage;
});

Given('the admin opens the users page', async ({ usersPage }) => {
  await usersPage.goto();
  await expect(usersPage.heading).toBeVisible();
});

When("the admin searches for the user's email", async ({ usersPage, scenario }) => {
  await usersPage.search(scenarioUser(scenario).email);
});

// ─── Create / edit / delete ────────────────────────────────────────────────

When('the admin creates a {string} user', async ({ usersPage, users, scenario }, role: string) => {
  const email = FakerHelper.email();
  users.trackEmail(email);
  scenario.user = { id: '', email, name: FakerHelper.fullName(), password: '', role: 'user' };

  await usersPage.addUserButton.click();
  await usersPage.form.nameInput.fill(scenario.user.name);
  await usersPage.form.emailInput.fill(email);
  await usersPage.form.choose(usersPage.form.roleSelect, role);
  await usersPage.form.save();
  await expect(usersPage.page.getByText('User created successfully')).toBeVisible();
  await usersPage.search(email);
});

Then(
  /^(?:the new user|the user) is listed as "([^"]+)" and "([^"]+)"$/,
  async ({ usersPage, scenario }, role: string, status: string) => {
    await usersPage.expectRow(scenarioUser(scenario).email, { role, status });
  },
);

Then('the new user receives an email to set their password', async ({ mailbox, scenario }) => {
  await mailbox.waitForToken(scenarioUser(scenario).email, /account is ready/i, 'reset-password');
});

Then('only that user is listed', async ({ usersPage, scenario }) => {
  await expect(usersPage.rows).toHaveCount(1);
  await expect(usersPage.rows).toContainText(scenarioUser(scenario).email);
});

async function editUser(usersPage: UsersPage, email: string, change: () => Promise<void>) {
  await usersPage.openRowAction(email, 'Edit');
  await change();
  await usersPage.form.save();
  await expect(usersPage.page.getByText('User updated successfully')).toBeVisible();
  await expect(usersPage.form.dialog).toBeHidden();
}

When(
  "the admin changes the user's role to {string}",
  async ({ usersPage, scenario }, role: string) => {
    await editUser(usersPage, scenarioUser(scenario).email, () =>
      usersPage.form.choose(usersPage.form.roleSelect, role),
    );
  },
);

When(
  "the admin changes the user's status to {string}",
  async ({ usersPage, scenario }, status: string) => {
    await editUser(usersPage, scenarioUser(scenario).email, () =>
      usersPage.form.choose(usersPage.form.statusSelect, status),
    );
  },
);

When('the admin deletes the user', async ({ usersPage, scenario }) => {
  await usersPage.openRowAction(scenarioUser(scenario).email, 'Delete');
  await usersPage.confirm('Delete');
  await expect(usersPage.page.getByText('User deleted successfully')).toBeVisible();
});

Then('the user is no longer listed', async ({ usersPage, scenario }) => {
  await expect(usersPage.row(scenarioUser(scenario).email)).toHaveCount(0);
});

Then('the user cannot sign in: {string}', async ({ otherDevice, scenario }, message: string) => {
  const user = scenarioUser(scenario);
  const loginPage = new LoginPage(await otherDevice());
  await loginPage.goto();
  await loginPage.login(user.email, user.password);
  await loginPage.expectFormError(message);
});

// ─── Reset 2FA ─────────────────────────────────────────────────────────────

When("the admin resets the user's two-factor authentication", async ({ usersPage, scenario }) => {
  const { email } = scenarioUser(scenario);
  await usersPage.openRowAction(email, 'Reset 2FA');
  await usersPage.confirm('Reset 2FA');
  await expect(
    usersPage.page.getByText(`Two-factor authentication reset for ${email}`),
  ).toBeVisible();
});

Then(
  'the user signs in on their device without a two-factor code',
  async ({ otherDevice, scenario }) => {
    const user = scenarioUser(scenario);
    const loginPage = new LoginPage(await otherDevice());
    await loginPage.goto();
    await loginPage.login(user.email, user.password);
    await loginPage.expectSignedInAt();
  },
);

// ─── Invitations ───────────────────────────────────────────────────────────

When(
  'the admin invites a new {string}',
  async ({ usersPage, inviteDialog, users, scenario }, role: string) => {
    const email = FakerHelper.email();
    users.trackInvitation(email);
    scenario.user = {
      id: '',
      email,
      name: FakerHelper.fullName(),
      password: FakerHelper.password(),
      role: role.toLowerCase() as 'user',
    };
    await usersPage.inviteButton.click();
    await inviteDialog.invite(email, role);
  },
);

Then('the invitation is listed as open', async ({ inviteDialog, scenario }) => {
  await expect(inviteDialog.invitation(scenarioUser(scenario).email)).toBeVisible();
});

When('the admin revokes the invitation', async ({ inviteDialog, scenario }) => {
  await inviteDialog.revoke(scenarioUser(scenario).email);
});

/** The invitee uses their own browser: the admin stays signed in on `page`. */
async function openInvitation(
  scenario: ScenarioState,
  otherDevice: () => Promise<Page>,
  token: string,
) {
  const page = await otherDevice();
  scenario.inviteePage = page;
  const acceptPage = new AcceptInvitePage(page);
  await acceptPage.goto(token);
  return acceptPage;
}

When(
  'the invitee accepts the invitation from their email',
  async ({ mailbox, otherDevice, scenario }) => {
    const user = scenarioUser(scenario);
    const token = await mailbox.waitForToken(user.email, /invited/i, 'accept-invite');
    const acceptPage = await openInvitation(scenario, otherDevice, token);
    await acceptPage.accept(user);
    await expect(acceptPage.page).toHaveURL(/\/login/);
  },
);

When('the invitee signs in', async ({ scenario }) => {
  const user = scenarioUser(scenario);
  const loginPage = new LoginPage(scenario.inviteePage as Page);
  await loginPage.goto();
  await loginPage.login(user.email, user.password);
  await loginPage.expectSignedInAt();
});

Then('the invitee has the role {string}', async ({ scenario }, role: string) => {
  const profilePage = new ProfilePage(scenario.inviteePage as Page);
  await profilePage.goto();
  await expect(profilePage.page.getByText(role, { exact: true })).toBeVisible();
});

Then(
  'the invitation link no longer creates an account',
  async ({ mailbox, otherDevice, api, adminToken, scenario }) => {
    const user = scenarioUser(scenario);
    const token = await mailbox.waitForToken(user.email, /invited/i, 'accept-invite');
    const acceptPage = await openInvitation(scenario, otherDevice, token);
    const response = acceptPage.page.waitForResponse('**/api/auth/invitations/accept');
    await acceptPage.accept(user);
    expect((await response).ok()).toBe(false);
    await expect(acceptPage.page).toHaveURL(/\/accept-invite/);
    expect(await api.findUserByEmail(await adminToken(), user.email)).toBeUndefined();
  },
);

// ─── Concurrent edits ──────────────────────────────────────────────────────

Given('the admin has the users page open in two tabs', async ({ page, usersPage, scenario }) => {
  await usersPage.goto();
  const second = new UsersPage(await page.context().newPage());
  await second.goto();
  scenario.secondTab = second;
});

When("the admin opens the user's edit dialog in the first tab", async ({ usersPage, scenario }) => {
  const { email } = scenarioUser(scenario);
  await usersPage.search(email);
  await usersPage.openRowAction(email, 'Edit');
  await expect(usersPage.form.dialog).toBeVisible();
});

When(
  "the user's role is changed to {string} in the second tab",
  async ({ scenario }, role: string) => {
    const second = scenario.secondTab as UsersPage;
    await second.search(scenarioUser(scenario).email);
    await editUser(second, scenarioUser(scenario).email, () =>
      second.form.choose(second.form.roleSelect, role),
    );
  },
);

When(
  'the admin sets the status to {string} in the first tab and saves',
  async ({ usersPage }, status: string) => {
    await usersPage.form.choose(usersPage.form.statusSelect, status);
    await usersPage.form.save();
  },
);

Then('the first tab says the user was changed by someone else', async ({ page, usersPage }) => {
  await expect(page.getByText('This user was changed by someone else')).toBeVisible();
  // Close the stale dialog to look at the refreshed table
  await page.keyboard.press('Escape');
  await expect(usersPage.form.dialog).toBeHidden();
  await waitForHydration(page);
});
