import { readFile } from 'node:fs/promises';
import { expect, expectNoSideScroll, signIn, test } from './test';

test.describe('signed out', () => {
  // The server refuses a visitor without a session: the browser logs it.
  test.use({ expected: /status of 401/ });

  test('asks a visitor to sign in, then opens the page they wanted', async ({ page }) => {
    await page.goto('/app/projets');
    await expect(page).toHaveURL(/\/connexion/);
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Enter with the demo account' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  });

  test('refuses a wrong password', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByLabel('Email').fill('demo@tickwise.test');
    await page.getByLabel('Password', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /\w/ })).toBeVisible();
    await expect(page).toHaveURL(/\/connexion/);
  });
});

test('shows the day on the dashboard', async ({ page }) => {
  await signIn(page);
  for (const name of ['Activity', 'Projects', 'Languages', 'Goals']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'boutique-api' }).first()).toBeVisible();
  await expectNoSideScroll(page);
});

// The server runs in UTC. At any hour, at least one of these two places is on another day.
for (const timezoneId of ['Etc/GMT+12', 'Pacific/Kiritimati']) {
  test.describe(`far from the server, in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test('shows the date of the person, not of the server', async ({ page }) => {
      // Five full page loads: allow for a slow computer.
      test.slow();
      await signIn(page);
      for (const path of ['/app/agents', '/app/journal', '/app/factures', '/app/reglages/donnees', '/app']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // Errors of the first display are reported before the requests end.
        await page.waitForLoadState('networkidle');
      }
      const day = await page.evaluate(() => new Date().getDate());
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`\\b${day}\\b`));
    });
  });
}

test('opens a project from the list', async ({ page }) => {
  await signIn(page);
  await page.goto('/app/projets');
  await page.getByRole('main').getByRole('link', { name: 'boutique-api' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'boutique-api' })).toBeVisible();
  for (const name of ['Branches', 'Files']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expectNoSideScroll(page);
});

test('shows what the agents did and cost', async ({ page }) => {
  await signIn(page);
  await page.goto('/app/agents');
  await expect(page.getByRole('heading', { level: 1, name: 'AI agents' })).toBeVisible();
  await expect(page.getByText('Claude Code').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Who wrote the lines' })).toBeVisible();
  await expectNoSideScroll(page);
});

test('creates a goal and keeps it after a reload', async ({ page }, info) => {
  // Desktop and phone share the test server: each one needs its own name.
  const title = `Write more tests (${info.project.name})`;
  await signIn(page);
  await page.goto('/app/objectifs');
  await page.getByRole('button', { name: 'New goal' }).click();
  const dialog = page.getByRole('dialog', { name: 'New goal' });
  await dialog.getByLabel(/^Name/).fill(title);
  await expectNoSideScroll(page);
  await dialog.getByRole('button', { name: 'Create goal' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('main').getByText(title)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('main').getByText(title)).toBeVisible();
  await expectNoSideScroll(page);
});

test('prepares an invoice for a Polish client and downloads it', async ({ page }) => {
  await signIn(page);
  await page.goto('/app/factures');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog', { name: 'New invoice' });
  await dialog.getByLabel('Client').fill('Łukasz Żak 日');
  await dialog.getByText('boutique-api').click();
  await dialog.getByLabel('Hourly rate').fill('45');
  await expect(dialog.getByRole('status')).toContainText('日');
  await dialog.getByLabel('Client').fill('Łukasz Żak');
  await expect(dialog.getByRole('status')).toBeHidden();
  // On a phone this window is taller than the screen: its last button must stay within reach.
  await dialog.getByRole('button', { name: 'Prepare the draft' }).click();
  await expect(page.getByText('Łukasz Żak')).toBeVisible();
  await expectNoSideScroll(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the PDF' }).click();
  const file = await readFile(await (await download).path(), 'latin1');
  expect(file).toContain('/FontFile2');
});
