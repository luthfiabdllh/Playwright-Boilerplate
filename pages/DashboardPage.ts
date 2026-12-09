import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

/** Authenticated app shell (sidebar, header, user menu) and `/dashboard`. */
export class DashboardPage {
  readonly mainContent: Locator;
  readonly header: Locator;
  readonly logoutItem: Locator;

  constructor(readonly page: Page) {
    this.mainContent = page.locator('#main-content');
    this.header = page.locator('#dashboard-header');
    this.logoutItem = page.locator('#logout-button');
  }

  /** The avatar button that opens the user menu ("User menu for <name>"). */
  userMenu(name?: string) {
    return this.page.getByRole('button', {
      name: name ? `User menu for ${name}` : /^User menu for /,
    });
  }

  async goto() {
    await gotoHydrated(this.page, '/dashboard');
    await this.expectVisible();
  }

  async expectVisible() {
    await expect(this.page).toHaveURL(/\/dashboard/);
    await expect(this.mainContent).toBeVisible();
  }

  async logout() {
    await this.userMenu().click();
    await this.logoutItem.click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}
