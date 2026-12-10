import type { APIRequestContext, APIResponse } from '@playwright/test';
import { env } from '../env';
import { TotpDevice } from '../totp';

export type Role = 'admin' | 'moderator' | 'user';

export interface BackendUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'inactive';
  version: number;
}

export class BackendError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

export type SignInResult =
  | { status: 'authenticated'; accessToken: string }
  | { status: 'mfa_required' | 'mfa_setup_required'; mfaToken: string };

/**
 * nest-boilerplate API (`API_URL`), used to arrange and clean up test data.
 * Unwraps the `{ success, data, error }` envelope; failures throw `BackendError`.
 */
export class BackendApi {
  constructor(private readonly request: APIRequestContext) {}

  // ─── Sessions ───────────────────────────────────────────────────────────

  /** First sign-in step, as the backend returns it. */
  login(email: string, password: string, trustedDeviceToken?: string) {
    return this.call<SignInResult>('POST', '/auth/login', { email, password, trustedDeviceToken });
  }

  /**
   * Access token for an account. Answers the 2FA step with a remembered-device
   * token (no code needed) or, failing that, a code from the device.
   */
  async signIn(
    email: string,
    password: string,
    device?: TotpDevice,
    trustedDeviceToken?: string,
  ): Promise<string> {
    const result = await this.login(email, password, trustedDeviceToken);
    if (result.status === 'authenticated') return result.accessToken;
    if (result.status === 'mfa_required' && device) {
      const verified = await this.call<SignInResult>('POST', '/auth/mfa/verify', {
        mfaToken: result.mfaToken,
        code: await device.code(),
      });
      if (verified.status === 'authenticated') return verified.accessToken;
    }
    throw new Error(`Cannot sign in ${email} through the API: ${result.status}`);
  }

  /** Signs in with a 2FA code and "remember this device"; returns the device token. */
  async rememberDevice(email: string, password: string, device: TotpDevice): Promise<string> {
    const first = await this.login(email, password);
    if (first.status !== 'mfa_required') {
      throw new Error(`Expected ${email} to need a 2FA code, got: ${first.status}`);
    }
    // The current code may already be spent (each one works once, e.g. by
    // another run): retry once with the next period's code.
    for (let attempt = 1; ; attempt++) {
      try {
        const verified = await this.call<SignInResult & { trustedDeviceToken?: string }>(
          'POST',
          '/auth/mfa/verify',
          { mfaToken: first.mfaToken, code: await device.code(), rememberDevice: true },
        );
        if (!verified.trustedDeviceToken) throw new Error(`No trusted-device token for ${email}`);
        return verified.trustedDeviceToken;
      } catch (error) {
        const spent = error instanceof BackendError && error.code === 'AUTH_MFA_CODE_INVALID';
        if (!spent || attempt >= 2) throw error;
      }
    }
  }

  /** Forced 2FA setup during sign-in (`mfa_setup_required`), like the setup screen does. */
  async completeForcedEnrolment(
    mfaToken: string,
  ): Promise<{ device: TotpDevice; recoveryCodes: string[] }> {
    const { secret } = await this.call<{ secret: string }>('POST', '/auth/mfa/enroll/start', {
      mfaToken,
    });
    const device = new TotpDevice(secret);
    const { recoveryCodes } = await this.call<{ recoveryCodes: string[] }>(
      'POST',
      '/auth/mfa/enroll/confirm',
      { mfaToken, code: await device.code() },
    );
    return { device, recoveryCodes };
  }

  // ─── Users (admin token) ────────────────────────────────────────────────

  createUser(token: string, body: { email: string; name: string; role: Role }) {
    return this.call<BackendUser>('POST', '/users', body, token);
  }

  getUser(token: string, id: string) {
    return this.call<BackendUser>('GET', `/users/${id}`, undefined, token);
  }

  async findUserByEmail(token: string, email: string): Promise<BackendUser | undefined> {
    const users = await this.call<BackendUser[]>(
      'GET',
      `/users?search=${encodeURIComponent(email)}&limit=10`,
      undefined,
      token,
    );
    return users.find((user) => user.email === email);
  }

  /** Soft delete; a user that is already gone is fine. */
  async deleteUser(token: string, id: string): Promise<void> {
    try {
      await this.call('DELETE', `/users/${id}`, undefined, token);
    } catch (error) {
      if (!(error instanceof BackendError && error.status === 404)) throw error;
    }
  }

  listInvitations(token: string) {
    return this.call<{ id: string; email: string }[]>(
      'GET',
      '/users/invitations?limit=100',
      undefined,
      token,
    );
  }

  async revokeInvitation(token: string, id: string): Promise<void> {
    try {
      await this.call('DELETE', `/users/invitations/${id}`, undefined, token);
    } catch (error) {
      if (!(error instanceof BackendError && error.status === 404)) throw error;
    }
  }

  createInvitation(token: string, body: { email: string; role: Role }) {
    return this.call<{ id: string; email: string; role: Role }>(
      'POST',
      '/users/invitations',
      body,
      token,
    );
  }

  // ─── Account (public / own token) ───────────────────────────────────────

  resetPassword(token: string, password: string) {
    return this.call('POST', '/auth/reset-password', { token, password });
  }

  /** Turns on 2FA for the token's account; returns its secret and recovery codes. */
  async enableMfa(accessToken: string): Promise<{ device: TotpDevice; recoveryCodes: string[] }> {
    const { secret } = await this.call<{ secret: string }>(
      'POST',
      '/auth/mfa/setup',
      undefined,
      accessToken,
    );
    const device = new TotpDevice(secret);
    const { recoveryCodes } = await this.call<{ recoveryCodes: string[] }>(
      'POST',
      '/auth/mfa/enable',
      { code: await device.code() },
      accessToken,
    );
    return { device, recoveryCodes };
  }

  // ─── Plumbing ───────────────────────────────────────────────────────────

  async call<T = unknown>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    token?: string,
  ): Promise<T> {
    const res = await this.request.fetch(`${env.apiUrl}${path}`, {
      method,
      data: body,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return unwrap<T>(res, `${method} ${path}`);
  }
}

async function unwrap<T>(res: APIResponse, label: string): Promise<T> {
  const payload = (await res.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;
  if (!res.ok()) {
    throw new BackendError(
      res.status(),
      payload?.error?.code,
      `${label} → ${res.status()} ${payload?.error?.code ?? ''} ${payload?.error?.message ?? ''}`.trim(),
    );
  }
  return payload?.data as T;
}
