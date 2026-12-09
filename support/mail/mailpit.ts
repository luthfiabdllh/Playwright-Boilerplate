import { expect, type APIRequestContext } from '@playwright/test';
import { env } from '../env';

export interface MailMessage {
  id: string;
  subject: string;
  text: string;
  html: string;
}

interface SearchResult {
  messages: { ID: string; Subject: string; Created: string }[];
}

/** Paths of the links the backend sends (`APP_URL/<path>?token=...`). */
export type EmailLinkPath = 'reset-password' | 'verify-email' | 'accept-invite';

/**
 * Reads the emails the backend sends, through the Mailpit API.
 * Every lookup is per recipient, so parallel tests never see each other's mail.
 */
export class Mailbox {
  constructor(private readonly request: APIRequestContext) {}

  /** Waits for the newest email to `to` whose subject matches, and returns it. */
  async waitFor(to: string, subject: RegExp, timeoutMs = 20_000): Promise<MailMessage> {
    let found: SearchResult['messages'][number] | undefined;
    await expect
      .poll(
        async () => {
          const result = await this.get<SearchResult>(
            `/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
          );
          found = result.messages.find((message) => subject.test(message.Subject));
          return Boolean(found);
        },
        { message: `email to ${to} with subject ${subject}`, timeout: timeoutMs },
      )
      .toBe(true);

    const message = await this.get<{ Subject: string; Text: string; HTML: string }>(
      `/api/v1/message/${found!.ID}`,
    );
    return { id: found!.ID, subject: message.Subject, text: message.Text, html: message.HTML };
  }

  /** Waits for an email to `to` and returns the token of its link to `path`. */
  async waitForToken(to: string, subject: RegExp, path: EmailLinkPath): Promise<string> {
    const message = await this.waitFor(to, subject);
    const token = findLinks(message.text)
      .filter((url) => url.pathname === `/${path}`)
      .map((url) => url.searchParams.get('token'))
      .find(Boolean);
    if (!token) throw new Error(`No /${path} link in "${message.subject}" to ${to}`);
    return token;
  }

  /** Deletes every email to `to` (test teardown). */
  async clear(to: string): Promise<void> {
    await this.request.delete(
      `${env.mailpit.url}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
      { headers: this.headers() },
    );
  }

  private async get<T>(path: string): Promise<T> {
    const res = await this.request.get(`${env.mailpit.url}${path}`, { headers: this.headers() });
    if (!res.ok()) throw new Error(`Mailpit ${path} → ${res.status()}`);
    return (await res.json()) as T;
  }

  private headers(): Record<string, string> {
    const { username, password } = env.mailpit;
    if (!username || !password) return {};
    return { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` };
  }
}

/** Every http(s) URL in a text body (the plain-text part of the email). */
function findLinks(text: string): URL[] {
  return (text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []).flatMap((raw) => {
    try {
      return [new URL(raw)];
    } catch {
      return [];
    }
  });
}
