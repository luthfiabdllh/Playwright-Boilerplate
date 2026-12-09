import { expect, type Page } from '@playwright/test';

/**
 * Waits until React has hydrated the current document (next-boilerplate sets
 * `<html data-hydrated="true">`). Typing into server-rendered inputs before
 * that can lose or mangle the value — call it after every full navigation.
 */
export async function waitForHydration(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-hydrated', 'true');
}

/** `page.goto()` + `waitForHydration()`. */
export async function gotoHydrated(page: Page, url: string) {
  await page.goto(url);
  await waitForHydration(page);
}
