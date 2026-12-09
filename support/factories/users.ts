import type { BackendApi, Role } from '../api/backend';
import { FakerHelper } from '../faker.helper';
import type { Mailbox } from '../mail/mailpit';
import type { TotpDevice } from '../totp';

export interface TestUser {
  id: string;
  email: string;
  name: string;
  password: string;
  role: Role;
  /** Present when the user has 2FA on. */
  device?: TotpDevice;
  recoveryCodes?: string[];
  /** The role requires 2FA and it has not been set up yet (`enrolRequiredMfa: false`). */
  mfaSetupPending?: boolean;
}

export interface CreateUserOptions {
  role?: Role;
  name?: string;
  /** Turn 2FA on (through the API) after the password is set. */
  mfa?: boolean;
  /**
   * When the backend requires 2FA for the role (`MFA_REQUIRED_ROLES`), set it
   * up right away (default) — or leave it pending to test the forced setup.
   */
  enrolRequiredMfa?: boolean;
}

/**
 * Creates real accounts the way an admin does: `POST /users`, then the
 * "account is ready" email → set the password with its token. Every user is
 * deleted (and its emails cleared) when the test ends.
 */
export class UserFactory {
  private readonly created: { id?: string; email: string }[] = [];
  private readonly invited: string[] = [];

  constructor(
    private readonly api: BackendApi,
    private readonly mailbox: Mailbox,
    private readonly adminToken: () => Promise<string>,
  ) {}

  async create({
    role = 'user',
    name,
    mfa = false,
    enrolRequiredMfa = true,
  }: CreateUserOptions = {}): Promise<TestUser> {
    const email = FakerHelper.email();
    const password = FakerHelper.password();
    const user = await this.api.createUser(await this.adminToken(), {
      email,
      name: name ?? FakerHelper.fullName(),
      role,
    });
    this.created.push({ id: user.id, email });
    const testUser: TestUser = { id: user.id, email, name: user.name, password, role };

    const token = await this.mailbox.waitForToken(email, /account is ready/i, 'reset-password');
    await this.api.resetPassword(token, password);

    const first = await this.api.login(email, password);
    if (first.status === 'mfa_setup_required') {
      if (enrolRequiredMfa) {
        Object.assign(testUser, await this.api.completeForcedEnrolment(first.mfaToken));
      } else {
        testUser.mfaSetupPending = true;
      }
    } else if (mfa && first.status === 'authenticated') {
      Object.assign(testUser, await this.api.enableMfa(first.accessToken));
    }
    return testUser;
  }

  /** Cleans up an account created outside the factory (e.g. signed up through the UI). */
  trackEmail(email: string) {
    this.created.push({ email });
  }

  /** Revokes the invitation to `email` if it is still open when the test ends. */
  trackInvitation(email: string) {
    this.invited.push(email);
    this.trackEmail(email);
  }

  async cleanup(): Promise<void> {
    const token = await this.adminToken();
    if (this.invited.length > 0) {
      const open = await this.api.listInvitations(token);
      for (const invitation of open.filter((i) => this.invited.includes(i.email))) {
        await this.api.revokeInvitation(token, invitation.id);
      }
      this.invited.length = 0;
    }
    for (const { id, email } of this.created.splice(0)) {
      const userId = id ?? (await this.api.findUserByEmail(token, email))?.id;
      if (userId) await this.api.deleteUser(token, userId);
      await this.mailbox.clear(email);
    }
  }
}
