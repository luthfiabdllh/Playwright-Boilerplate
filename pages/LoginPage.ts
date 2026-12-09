import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

/**
 * Login page (`/login`). Selectors follow the contract in
 * next-boilerplate/AGENTS.md → "Selector contract".
 */
export class LoginPage {
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  /** Server-side failure (wrong credentials, locked, deactivated, ...). */
  readonly formError: Locator;
  readonly emailError: Locator;
  readonly passwordError: Locator;
  readonly unverifiedNotice: Locator;

  constructor(readonly page: Page) {
    this.emailInput = page.getByLabel('Email address', { exact: true });
    this.passwordInput = page.getByLabel('Password', { exact: true });
    this.submitButton = page.locator('#login-submit');
    this.formError = page.getByTestId('login-error');
    this.emailError = page.locator('#login-email-error');
    this.passwordError = page.locator('#login-password-error');
    this.unverifiedNotice = page.getByTestId('login-unverified');
  }

  /** Opens `/login`, optionally with a post-login `?next=` path. */
  async goto(next?: string) {
    await gotoHydrated(this.page, next ? `/login?next=${encodeURIComponent(next)}` : '/login');
    await expect(this.submitButton).toBeVisible();
  }

  async fill(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
  }

  async submit() {
    await this.submitButton.click();
  }

  async login(email: string, password: string) {
    await this.fill(email, password);
    await this.submit();
  }

  async expectSignedInAt(path: RegExp | string = /\/dashboard/) {
    await expect(this.page).toHaveURL(path);
  }

  async expectFormError(message?: string | RegExp) {
    await expect(this.formError).toBeVisible();
    if (message) await expect(this.formError).toContainText(message);
    await expect(this.page).toHaveURL(/\/login/);
  }

  async expectRequiredFieldErrors() {
    await expect(this.emailError).toBeVisible();
    await expect(this.passwordError).toBeVisible();
  }
}
