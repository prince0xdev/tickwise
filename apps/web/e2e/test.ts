import { expect, test as base, type Page } from '@playwright/test';

/** Every page is watched: an error in the browser fails the test, even if the screen looks right. */
export const test = base.extend<{ expected: RegExp | null; watch: void }>({
  /** Browser errors that are part of the test, such as a refused sign-in. */
  expected: [null, { option: true }],
  watch: [async ({ page, expected }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' && !expected?.test(message.text())) errors.push(message.text()); });
    await use();
    expect(errors, 'errors in the browser').toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function signIn(page: Page): Promise<void> {
  await page.goto('/connexion');
  await page.getByRole('button', { name: 'Enter with the demo account' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** A page wider than the screen can be dragged sideways on a phone. */
export async function expectNoSideScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, 'pixels wider than the screen').toBeLessThanOrEqual(0);
}
