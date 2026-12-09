import { createBdd } from 'playwright-bdd';
import { test } from '../fixtures';
import type { TestUser } from '../support/factories/users';

const { Given } = createBdd(test);

/** The scenario's user; fails with a clear message when a Given step is missing. */
export function scenarioUser(scenario: { user?: TestUser }): TestUser {
  if (!scenario.user) throw new Error('No user in this scenario: start with an "... account" step');
  return scenario.user;
}

Given(
  'a {string} account with two-factor authentication',
  async ({ users, scenario }, role: string) => {
    scenario.user = await users.create({ role: role as TestUser['role'], mfa: true });
  },
);

Given('the user is signed in', async ({ signIn, scenario }) => {
  await signIn(scenarioUser(scenario));
});
