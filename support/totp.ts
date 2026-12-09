import { Secret, TOTP } from 'otpauth';

const PERIOD_SECONDS = 30;

/**
 * An authenticator app for one 2FA secret.
 *
 * The backend accepts each time step once and allows ±1 step of clock drift,
 * so `code()` returns a code for a step newer than the last one used — the
 * next step if needed — and only waits when that is still not enough.
 */
export class TotpDevice {
  private readonly totp: TOTP;
  private lastStep = -1;

  constructor(readonly secret: string) {
    this.totp = new TOTP({ secret: Secret.fromBase32(secret.replace(/\s+/g, '')) });
  }

  async code(): Promise<string> {
    const now = Math.floor(Date.now() / 1000 / PERIOD_SECONDS);
    let step = Math.max(now, this.lastStep + 1);
    if (step > now + 1) {
      // Both usable steps are spent: wait for the next period.
      const waitMs = (step - 1) * PERIOD_SECONDS * 1000 - Date.now() + 250;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      step = Math.max(Math.floor(Date.now() / 1000 / PERIOD_SECONDS), this.lastStep + 1);
    }
    this.lastStep = step;
    return this.totp.generate({ timestamp: step * PERIOD_SECONDS * 1000 });
  }
}
