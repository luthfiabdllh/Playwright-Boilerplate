import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

type Filter = 'action' | 'entityType' | 'entityId' | 'actorId';

/** `/audit-logs`: exact-match filters and cursor "Load more". */
export class AuditLogPage {
  readonly heading: Locator;
  readonly accessDenied: Locator;
  readonly rows: Locator;
  readonly applyButton: Locator;
  readonly loadMoreButton: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Audit Log', level: 1 });
    this.accessDenied = page.getByRole('heading', { name: 'Access Denied' });
    this.rows = page.getByTestId('audit-log-row');
    this.applyButton = page.getByRole('button', { name: 'Apply filters' });
    this.loadMoreButton = page.getByRole('button', { name: 'Load more' });
  }

  async goto() {
    await gotoHydrated(this.page, '/audit-logs');
  }

  async filter(filters: Partial<Record<Filter, string>>) {
    for (const [key, value] of Object.entries(filters)) {
      await this.page.locator(`#audit-filter-${key}`).fill(value);
    }
    await this.applyButton.click();
  }

  /**
   * Audit entries are written asynchronously (outbox): re-apply the filter
   * until `predicate` holds.
   */
  async waitFor(filters: Partial<Record<Filter, string>>, predicate: () => Promise<void>) {
    await expect(async () => {
      await this.filter(filters);
      await predicate();
    }).toPass({ timeout: 20_000 });
  }

  row(action: string): Locator {
    return this.rows.filter({ hasText: action });
  }
}
