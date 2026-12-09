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
}

export interface CreateUserOptions {
  role?: Role;
  name?: string;
  /** Turn 2FA on (through the API) after the password is set. */
  mfa?: boolean;
}

/**
 * Creates real accounts the way an admin does: `POST /users`, then the
 * "account is ready" email → set the password with its token. Every user is
 * deleted (and its emails cleared) when the test ends.
 */
export class UserFactory {
  private readonly created: TestUser[] = [];

  constructor(
    private readonly api: BackendApi,
    private readonly mailbox: Mailbox,
    private readonly adminToken: () => Promise<string>,
  ) {}

  async create({ role = 'user', name, mfa = false }: CreateUserOptions = {}): Promise<TestUser> {
    const email = FakerHelper.email();
    const password = FakerHelper.password();
    const user = await this.api.createUser(await this.adminToken(), {
      email,
      name: name ?? FakerHelper.fullName(),
      role,
    });
    const testUser: TestUser = { id: user.id, email, name: user.name, password, role };
    this.created.push(testUser);

    const token = await this.mailbox.waitForToken(email, /account is ready/i, 'reset-password');
    await this.api.resetPassword(token, password);

    if (mfa) {
      const accessToken = await this.api.signIn(email, password);
      const { device, recoveryCodes } = await this.api.enableMfa(accessToken);
      testUser.device = device;
      testUser.recoveryCodes = recoveryCodes;
    }
    return testUser;
  }

  /** Registers an address created elsewhere (e.g. through the UI) for cleanup. */
  track(user: Pick<TestUser, 'id' | 'email'>) {
    this.created.push({ ...user, name: '', password: '', role: 'user' });
  }

  async cleanup(): Promise<void> {
    const token = await this.adminToken();
    for (const user of this.created.splice(0)) {
      await this.api.deleteUser(token, user.id);
      await this.mailbox.clear(user.email);
    }
  }
}
