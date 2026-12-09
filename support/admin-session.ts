import fs from 'node:fs';
import path from 'node:path';

/**
 * "Remember this device" token of the bootstrap admin, written once by the
 * global setup when the admin has 2FA. Every admin sign-in (API and BFF)
 * sends it instead of a TOTP code, so parallel workers never compete for the
 * same 30-second code (the backend accepts each one once).
 */
const FILE = path.resolve(__dirname, '..', 'playwright', '.auth', 'admin.json');

export function saveAdminTrustedDevice(token: string | undefined) {
  if (!token) {
    fs.rmSync(FILE, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ trustedDeviceToken: token }));
}

export function adminTrustedDevice(): string | undefined {
  try {
    return (JSON.parse(fs.readFileSync(FILE, 'utf8')) as { trustedDeviceToken?: string })
      .trustedDeviceToken;
  } catch {
    return undefined;
  }
}
