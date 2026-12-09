import { request } from '@playwright/test';
import { BackendApi } from './api/backend';
import { saveAdminTrustedDevice } from './admin-session';
import { env } from './env';
import { TotpDevice } from './totp';

/** `host` is allowed by an entry (`example.com`, or `*.example.com` for subdomains). */
export function isAllowedHost(host: string, allowed: readonly string[]): boolean {
  const name = host.toLowerCase().replace(/^\[|\]$/g, '');
  return allowed.some((entry) =>
    entry.startsWith('*.') ? name.endsWith(entry.slice(1)) : name === entry,
  );
}

/**
 * Runs once before any worker:
 * 1. refuses to run against a host outside E2E_ALLOWED_HOSTS — the suite
 *    creates and deletes accounts, so it must never reach production;
 * 2. when the bootstrap admin has 2FA, signs it in once with a TOTP code and
 *    "remember this device", for every later admin sign-in to reuse.
 */
export default async function globalSetup() {
  const targets = { BASE_URL: env.baseUrl, API_URL: env.apiUrl, MAILPIT_URL: env.mailpit.url };
  const refused = Object.entries(targets).filter(
    ([, url]) => !isAllowedHost(new URL(url).hostname, env.allowedHosts),
  );
  if (refused.length > 0) {
    throw new Error(
      `Refusing to run: ${refused.map(([name, url]) => `${name}=${url}`).join(', ')} ` +
        `is not in E2E_ALLOWED_HOSTS (${env.allowedHosts.join(', ')}). ` +
        'The suite creates and deletes data — add the host only if it is a test environment.',
    );
  }

  const admin = env.admin;
  if (!admin.totpSecret) {
    saveAdminTrustedDevice(undefined);
    return;
  }
  const context = await request.newContext();
  try {
    const api = new BackendApi(context);
    saveAdminTrustedDevice(
      await api.rememberDevice(admin.email, admin.password, new TotpDevice(admin.totpSecret)),
    );
  } finally {
    await context.dispose();
  }
}
