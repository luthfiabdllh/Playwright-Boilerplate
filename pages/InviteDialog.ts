import { expect, type Locator, type Page } from '@playwright/test';

/** "Invite user" dialog on `/users`: send form + open invitations list. */
export class InviteDialog {
  readonly dialog: Locator;
  readonly emailInput: Locator;
  readonly roleSelect: Locator;
  readonly sendButton: Locator;
  readonly openInvitations: Locator;

  constructor(readonly page: Page) {
    this.dialog = page.getByRole('dialog');
    this.emailInput = this.dialog.locator('#invite-email');
    this.roleSelect = this.dialog.locator('#invite-role');
    this.sendButton = this.dialog.locator('#invite-send');
    this.openInvitations = this.dialog.getByRole('region', { name: 'Open invitations' });
  }

  async invite(email: string, role: string) {
    await this.emailInput.fill(email);
    await this.roleSelect.click();
    await this.page.getByRole('option', { name: role, exact: true }).click();
    await this.sendButton.click();
    await expect(this.page.getByText(`Invitation sent to ${email}`)).toBeVisible();
  }

  invitation(email: string): Locator {
    return this.openInvitations.getByRole('listitem').filter({ hasText: email });
  }

  async revoke(email: string) {
    await this.openInvitations
      .getByRole('button', { name: `Revoke invitation for ${email}` })
      .click();
    await expect(this.invitation(email)).toHaveCount(0);
  }
}
