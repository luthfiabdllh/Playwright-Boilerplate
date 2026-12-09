import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

/** `/profile`: personal info, change password, and the Security card. */
export class ProfilePage {
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly saveButton: Locator;
  readonly currentPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmNewPasswordInput: Locator;
  readonly updatePasswordButton: Locator;
  // Security card
  readonly mfaStatus: Locator;
  readonly enableMfaButton: Locator;
  readonly turnOffMfaButton: Locator;
  readonly mfaDialog: Locator;

  constructor(readonly page: Page) {
    this.nameInput = page.locator('#profile-name');
    this.emailInput = page.locator('#profile-email');
    this.saveButton = page.getByRole('button', { name: 'Save Changes' });
    this.currentPasswordInput = page.locator('#current-password');
    this.newPasswordInput = page.locator('#new-password');
    this.confirmNewPasswordInput = page.locator('#confirm-new-password');
    this.updatePasswordButton = page.getByRole('button', { name: 'Update Password' });
    this.mfaStatus = page.getByTestId('mfa-status');
    this.enableMfaButton = page.locator('#mfa-enable');
    this.turnOffMfaButton = page.getByRole('button', { name: 'Turn off', exact: true });
    this.mfaDialog = page.getByRole('dialog');
  }

  async goto() {
    await gotoHydrated(this.page, '/profile');
    await expect(this.page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  }

  async rename(name: string) {
    await this.nameInput.fill(name);
    await this.saveButton.click();
    await expect(this.page.getByText('Profile updated successfully')).toBeVisible();
  }

  async changePassword(current: string, next: string) {
    await this.currentPasswordInput.fill(current);
    await this.newPasswordInput.fill(next);
    await this.confirmNewPasswordInput.fill(next);
    await this.updatePasswordButton.click();
    await expect(this.page.getByText('Password updated successfully')).toBeVisible();
  }

  async expectMfaStatus(status: 'On' | 'Off') {
    await expect(this.mfaStatus).toHaveText(status);
  }

  async turnOffMfa(password: string, code: string) {
    await this.turnOffMfaButton.click();
    await this.mfaDialog.locator('#mfa-disable-password').fill(password);
    await this.mfaDialog.locator('#mfa-dialog-code').fill(code);
    await this.mfaDialog.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(this.mfaDialog).toBeHidden();
  }
}
