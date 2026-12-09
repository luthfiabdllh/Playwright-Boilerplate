import { defineConfig, devices } from '@playwright/test';
import { cucumberReporter, defineBddConfig } from 'playwright-bdd';
import { env } from './support/env';

const testDir = defineBddConfig({
  features: './features/**/*.feature',
  steps: ['./steps/**/*.steps.ts', './fixtures/index.ts'],
});

export default defineConfig({
  testDir,
  // Host allowlist + one 2FA sign-in for the bootstrap admin
  globalSetup: './support/global-setup.ts',

  // Every scenario creates its own data, so scenarios can run in parallel.
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: env.isCI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: env.defaultTimeout },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    cucumberReporter('html', { outputFile: 'cucumber-report/index.html' }),
    ...(env.isCI ? [['junit', { outputFile: 'test-results/junit.xml' }] as const] : []),
  ],

  use: {
    baseURL: env.baseUrl,
    actionTimeout: env.defaultTimeout,
    navigationTimeout: env.defaultTimeout * 2,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: env.isCI ? 'retain-on-failure' : 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
