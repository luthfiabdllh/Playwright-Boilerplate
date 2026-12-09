import { expect, type Page } from '@playwright/test';
import { env } from './env';
import type { TotpDevice } from './totp';

export interface Credentials {
  email: string;
  password: string;
  device?: TotpDevice;
  /** Unused recovery codes; one is spent when no TOTP code is available without waiting. */
  recoveryCodes?: string[];
}

/**
 * Signs the page's browser context in through the BFF (`/api/auth/login`),
 * without the UI: the httpOnly auth cookies land in the context, exactly as
 * after a real login. Answers the 2FA step when the account has a device.
 * The login form itself is covered by `features/auth/login.feature`.
 */
export async function signInBrowser(page: Page, credentials: Credentials) {
  const { email, password, device } = credentials;
  // The BFF rejects state-changing requests from other origins (CSRF check).
  const headers = { Origin: new URL(env.baseUrl).origin };

  const login = await page.request.post('/api/auth/login', { data: { email, password }, headers });
  expect(login.ok(), `BFF login for ${email} → ${login.status()}`).toBe(true);
  let step = ((await login.json()) as { data: { status: string } }).data.status;

  if (step === 'mfa_required' && device) {
    // Each TOTP period can be used once and the UI steps of a scenario need
    // their own codes: spend a recovery code here while any is left (the
    // list is updated in place), otherwise a TOTP code.
    const recoveryCode = credentials.recoveryCodes?.shift();
    const verify = await page.request.post('/api/auth/mfa/verify', {
      data: recoveryCode ? { recoveryCode } : { code: await device.code() },
      headers,
    });
    expect(verify.ok(), `BFF 2FA for ${email} → ${verify.status()}`).toBe(true);
    step = ((await verify.json()) as { data: { status: string } }).data.status;
  }
  expect(step, `sign-in step for ${email}`).toBe('authenticated');
}
