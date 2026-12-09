import { createBdd } from 'playwright-bdd';
import { expect, test } from '../../fixtures';
import { scenarioUser } from '../common.steps';

const { Given, When, Then } = createBdd(test);

Given(
  'a {string} account that signed in {int} times',
  async ({ users, api, scenario }, role: string, times: number) => {
    const user = await users.create({ role: role as 'user' });
    for (let i = 0; i < times; i++) await api.login(user.email, user.password);
    scenario.user = user;
    scenario.expectedSignIns = times;
  },
);

When('the admin opens the audit log for the user', async ({ auditLogPage, scenario }) => {
  const user = scenarioUser(scenario);
  await auditLogPage.goto();
  // Entries arrive through the outbox: wait until the newest expected one is there
  const minimum = Math.min(Number(scenario.expectedSignIns ?? 1), 25);
  await auditLogPage.waitFor({ entityId: user.id }, async () => {
    expect(await auditLogPage.rows.count()).toBeGreaterThanOrEqual(minimum);
  });
});

When(
  'the admin opens the audit log for the user, filtered by {string}',
  async ({ auditLogPage, scenario }, action: string) => {
    await auditLogPage.goto();
    await auditLogPage.waitFor({ entityId: scenarioUser(scenario).id, action }, async () => {
      await expect(auditLogPage.rows.first()).toBeVisible({ timeout: 1_000 });
    });
  },
);

Then('the audit log shows {string}', async ({ auditLogPage, scenario }, action: string) => {
  await auditLogPage.waitFor({ entityId: scenarioUser(scenario).id }, async () => {
    await expect(auditLogPage.row(action).first()).toBeVisible({ timeout: 1_000 });
  });
});

Then('every entry shown is {string}', async ({ auditLogPage }, action: string) => {
  expect(await auditLogPage.rows.count()).toBeGreaterThan(0);
  for (const row of await auditLogPage.rows.all()) {
    await expect(row.getByRole('cell').nth(1)).toHaveText(action);
  }
});

Then('{int} entries are shown', async ({ auditLogPage }, count: number) => {
  await expect(auditLogPage.rows).toHaveCount(count);
});

When('the admin loads more entries', async ({ auditLogPage }) => {
  await auditLogPage.loadMoreButton.click();
});

Then('more than {int} entries are shown', async ({ auditLogPage }, count: number) => {
  await expect(async () => {
    expect(await auditLogPage.rows.count()).toBeGreaterThan(count);
  }).toPass();
});
