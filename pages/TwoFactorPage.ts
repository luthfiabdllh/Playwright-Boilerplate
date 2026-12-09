import { expect, type Locator, type Page } from '@playwright/test';
import type { TotpDevice } from '../support/totp';

/**
 * Two-factor UI: the sign-in challenge, the setup (QR + key + first code,
 * at sign-in or on the profile) and the recovery codes shown afterwards.
 */
export class TwoFactorPage {
  // Challenge at sign-in
  readonly challengeForm: Locator;
  readonly codeInput: Locator;
  readonly recoveryCodeInput: Locator;
  readonly useRecoveryCodeButton: Locator;
  readonly rememberDevice: Locator;
  readonly verifyButton: Locator;
  readonly error: Locator;
  // Setup
  readonly secret: Locator;
  readonly setupCodeInput: Locator;
  readonly setupSubmit: Locator;
  readonly recoveryCodes: Locator;
  readonly recoveryCodesDone: Locator;

  constructor(readonly page: Page) {
    this.challengeForm = page.getByRole('form', { name: 'Two-factor verification' });
    this.codeInput = page.locator('#mfa-code');
    this.recoveryCodeInput = page.locator('#mfa-recovery-code');
    this.useRecoveryCodeButton = page.getByRole('button', { name: 'Use a recovery code instead' });
    this.rememberDevice = page.locator('#mfa-remember');
    this.verifyButton = page.locator('#mfa-submit');
    this.error = page.locator('#mfa-error');
    this.secret = page.getByTestId('mfa-secret');
    this.setupCodeInput = page.locator('#mfa-setup-code');
    this.setupSubmit = page.locator('#mfa-setup-submit');
    this.recoveryCodes = page.getByTestId('recovery-codes');
    this.recoveryCodesDone = page.locator('#recovery-codes-done');
  }

  async expectChallenge() {
    await expect(this.challengeForm).toBeVisible();
  }

  async enterCode(code: string, { remember = false } = {}) {
    await this.codeInput.fill(code);
    if (remember) await this.rememberDevice.check();
    await this.verifyButton.click();
  }

  async enterRecoveryCode(code: string) {
    await this.useRecoveryCodeButton.click();
    await this.recoveryCodeInput.fill(code);
    await this.verifyButton.click();
  }

  /** Reads the key shown next to the QR code (what a user types into their app). */
  async readSecret(): Promise<string> {
    await expect(this.secret).toBeVisible();
    return (await this.secret.innerText()).replace(/\s+/g, '');
  }

  /** Completes the setup with the user's authenticator; returns the recovery codes. */
  async completeSetup(device: TotpDevice): Promise<string[]> {
    await this.setupCodeInput.fill(await device.code());
    await this.setupSubmit.click();
    await expect(this.recoveryCodes).toBeVisible();
    return this.recoveryCodes.getByRole('listitem').allInnerTexts();
  }
}
