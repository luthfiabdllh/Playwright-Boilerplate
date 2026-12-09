import { expect, type Locator, type Page } from '@playwright/test';
import { gotoHydrated } from '../support/hydration';

/** `/users`: table, filters, row actions and the create/edit dialog. */
export class UsersPage {
  readonly heading: Locator;
  readonly accessDenied: Locator;
  readonly searchInput: Locator;
  readonly rows: Locator;
  readonly inviteButton: Locator;
  readonly addUserButton: Locator;
  readonly confirmDialog: Locator;
  readonly form: UserFormDialog;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Users', level: 1 });
    this.accessDenied = page.getByRole('heading', { name: 'Access Denied' });
    this.searchInput = page.locator('#users-search');
    this.rows = page.getByTestId('user-row');
    this.inviteButton = page.getByRole('button', { name: 'Invite', exact: true });
    this.addUserButton = page.getByRole('button', { name: 'Add User' });
    this.confirmDialog = page.getByRole('alertdialog');
    this.form = new UserFormDialog(page);
  }

  async goto() {
    await gotoHydrated(this.page, '/users');
  }

  row(email: string): Locator {
    return this.rows.filter({ hasText: email });
  }

  /** Narrows the table to one user (the list is shared by every test). */
  async search(email: string) {
    await this.searchInput.fill(email);
    await expect(this.rows).toHaveCount(1);
    await expect(this.row(email)).toBeVisible();
  }

  async openRowAction(email: string, action: 'Edit' | 'Reset 2FA' | 'Delete') {
    await this.row(email).getByRole('button', { name: 'Actions' }).click();
    await this.page.getByRole('menuitem', { name: action }).click();
  }

  rowActions(): Locator {
    return this.page.getByRole('menuitem');
  }

  async confirm(label: string) {
    await this.confirmDialog.getByRole('button', { name: label }).click();
    await expect(this.confirmDialog).toBeHidden();
  }

  async expectRow(email: string, { role, status }: { role?: string; status?: string }) {
    const row = this.row(email);
    if (role) await expect(row.getByRole('cell').nth(2)).toHaveText(role);
    if (status) await expect(row.getByRole('cell').nth(3)).toHaveText(status);
  }
}

/** The "Create User" / "Edit User" dialog. */
export class UserFormDialog {
  readonly dialog: Locator;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly roleSelect: Locator;
  readonly statusSelect: Locator;
  readonly submitButton: Locator;

  constructor(readonly page: Page) {
    this.dialog = page.getByRole('dialog');
    this.nameInput = this.dialog.locator('#user-name');
    this.emailInput = this.dialog.locator('#user-email');
    this.roleSelect = this.dialog.locator('#user-role');
    this.statusSelect = this.dialog.locator('#user-status');
    this.submitButton = this.dialog.locator('#user-form-submit');
  }

  async choose(select: Locator, option: string) {
    await select.click();
    await this.page.getByRole('option', { name: option, exact: true }).click();
    await expect(select).toContainText(option);
  }

  async save() {
    await this.submitButton.click();
  }
}
