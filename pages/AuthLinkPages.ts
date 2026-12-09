import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

/** `/register` */
export class RegisterPage {
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;

  constructor(readonly page: Page) {
    this.nameInput = page.locator('#register-name');
    this.emailInput = page.locator('#register-email');
    this.passwordInput = page.locator('#register-password');
    this.confirmPasswordInput = page.locator('#register-confirm-password');
    this.submitButton = page.locator('#register-submit');
  }

  async goto() {
    await gotoHydrated(this.page, '/register');
    await expect(this.submitButton).toBeVisible();
  }

  async register(user: { name: string; email: string; password: string }) {
    await this.nameInput.fill(user.name);
    await this.emailInput.fill(user.email);
    await this.passwordInput.fill(user.password);
    await this.confirmPasswordInput.fill(user.password);
    await this.submitButton.click();
  }
}

/** `/forgot-password` */
export class ForgotPasswordPage {
  readonly emailInput: Locator;
  readonly submitButton: Locator;
  readonly confirmation: Locator;

  constructor(readonly page: Page) {
    this.emailInput = page.locator('#forgot-email');
    this.submitButton = page.locator('#forgot-submit');
    this.confirmation = page.getByText('If an account exists with this email');
  }

  async goto() {
    await gotoHydrated(this.page, '/forgot-password');
    await expect(this.submitButton).toBeVisible();
  }

  async request(email: string) {
    await this.emailInput.fill(email);
    await this.submitButton.click();
    await expect(this.confirmation).toBeVisible();
  }
}

/** `/reset-password?token=` (from the reset or account-setup email) */
export class ResetPasswordPage {
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;

  constructor(readonly page: Page) {
    this.passwordInput = page.locator('#reset-password');
    this.confirmPasswordInput = page.locator('#reset-confirm-password');
    this.submitButton = page.locator('#reset-submit');
  }

  async goto(token: string) {
    await gotoHydrated(this.page, `/reset-password?token=${encodeURIComponent(token)}`);
    await expect(this.submitButton).toBeVisible();
  }

  async setPassword(password: string) {
    await this.passwordInput.fill(password);
    await this.confirmPasswordInput.fill(password);
    await this.submitButton.click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}

/** `/verify-email?token=` — confirms on load. */
export class VerifyEmailPage {
  readonly success: Locator;

  constructor(readonly page: Page) {
    this.success = page.getByTestId('verify-email-success');
  }

  async open(token: string) {
    await gotoHydrated(this.page, `/verify-email?token=${encodeURIComponent(token)}`);
  }

  async expectConfirmed() {
    await expect(this.success).toBeVisible();
  }
}

/** `/accept-invite?token=` (from the invitation email) */
export class AcceptInvitePage {
  readonly nameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;

  constructor(readonly page: Page) {
    this.nameInput = page.locator('#accept-name');
    this.passwordInput = page.locator('#accept-password');
    this.confirmPasswordInput = page.locator('#accept-confirm-password');
    this.submitButton = page.locator('#accept-submit');
  }

  async goto(token: string) {
    await gotoHydrated(this.page, `/accept-invite?token=${encodeURIComponent(token)}`);
    await expect(this.submitButton).toBeVisible();
  }

  async accept({ name, password }: { name: string; password: string }) {
    await this.nameInput.fill(name);
    await this.passwordInput.fill(password);
    await this.confirmPasswordInput.fill(password);
    await this.submitButton.click();
  }
}
