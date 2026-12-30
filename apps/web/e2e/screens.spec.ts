import { readFile } from 'node:fs/promises';
import { expect, expectNoSideScroll, signIn, test } from './test';

test.describe('signed out', () => {
  // The server refuses a visitor without a session: the browser logs it.
  test.use({ expected: /status of (401|422)/ });

  test('asks a visitor to sign in, then opens the page they wanted', async ({ page }) => {
    await page.goto('/app/projects');
    await expect(page).toHaveURL(/\/sign-in/);
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Enter with the demo account' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
  });

  test('refuses a wrong password', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('demo@tickwise.test');
    await page.getByLabel('Password', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /\w/ })).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

test('signs in with GitHub, then opens the page they wanted', async ({ page }) => {
  await page.goto('/sign-in?next=/app/goals');
  await page.getByRole('button', { name: 'Continue with GitHub' }).click();
  await expect(page).toHaveURL(/\/app\/goals$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeVisible();
});

test('refuses a GitHub answer that this browser didn’t ask for', async ({ page, request }) => {
  // Someone else starts, then sends their own link to this person.
  const start = await request.post('/api/session/github', { data: { next: '/app' } });
  const { authorize_url } = (await start.json()) as { authorize_url: string };
  await page.goto(authorize_url);
  await expect(page).toHaveURL(/\/sign-in\?error=expired/);
  await expect(page.getByRole('alert').filter({ hasText: 'This sign-in has expired' })).toBeVisible();
  expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain('tickwise_session');
});

test('shows what an app asks for, and sends the answer back to it', async ({ page }) => {
  await signIn(page);
  const { app } = await (await page.request.post('/api/proxy/api/v1/oauth/apps', { data: { name: 'Desk lamp', redirect_uris: ['https://lamp.test/back'], confidential: false } })).json() as { app: { client_id: string } };
  await page.route('https://lamp.test/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>Lamp</title>' }));
  const ask = () => page.goto(`http://127.0.0.1:8110/api/v1/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: app.client_id, redirect_uri: 'https://lamp.test/back', scope: 'stats:read goals:write', state: 'abc', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' })}`);
  await ask();
  await expect(page.getByRole('heading', { level: 1, name: 'Allow “Desk lamp”?' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('It will be able to change');
  await expect(page.getByRole('main')).toContainText('lamp.test');
  await expectNoSideScroll(page);
  await page.getByRole('button', { name: 'Refuse' }).click();
  await expect(page).toHaveURL('https://lamp.test/back?error=access_denied&state=abc');
  await ask();
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await expect(page).toHaveURL(/lamp\.test\/back\?code=\w+&state=abc$/);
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
      for (const path of ['/app/agents', '/app/journal', '/app/invoices', '/app/settings/data', '/app']) {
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
  await page.goto('/app/projects');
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
  await page.goto('/app/goals');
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
  await page.goto('/app/invoices');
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

test('reads the documentation: search, copy, routes and language', async ({ page, isMobile }) => {
  await page.goto('/docs');
  await expect(page.getByRole('heading', { level: 1, name: 'What Tickwise is' })).toBeVisible();
  await expectNoSideScroll(page);
  await page.getByRole('button', { name: 'Search the documentation' }).click();
  await page.getByRole('searchbox', { name: 'Search the documentation' }).fill('reverse proxy');
  await page.getByRole('option', { name: 'Put https in front, Host it yourself' }).click();
  await expect(page).toHaveURL(/\/docs\/self-hosting#put-https-in-front$/);
  await expect(page.getByRole('heading', { name: 'Put https in front' })).toBeInViewport();
  await expectNoSideScroll(page);

  if (isMobile) await page.getByRole('button', { name: 'Documentation menu' }).click();
  await page.getByRole('navigation', { name: 'Documentation' }).getByRole('link', { name: 'API routes' }).click();
  await page.getByRole('searchbox', { name: 'Filter the routes' }).fill('stats:read summary');
  await expect(page.getByText('1 route', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /stats\/summary/ }).click();
  await expect(page.getByText('project_id')).toBeVisible();
  await expectNoSideScroll(page);

  await page.context().addCookies([{ name: 'tickwise_language', value: 'fr', url: page.url() }]);
  await page.goto('/docs/time#fix-a-mistake');
  await expect(page.getByRole('heading', { name: 'Corriger une erreur' })).toBeInViewport();
});

test('shows the progress of the roadmap', async ({ page }) => {
  await page.goto('/docs/roadmap');
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'v0.1: the foundation' }).filter({ hasText: /Built, waiting for the API: \d+/ })).toBeVisible();
  await expectNoSideScroll(page);
  await page.goto('/docs/whats-new');
  await expect(page.getByRole('heading', { level: 2, name: /^(Unreleased|v\d)/ }).first()).toBeVisible();
  await expectNoSideScroll(page);
});

test('has no documentation page for an unknown address', async ({ page, request }) => {
  for (const address of ['/docs/nothing', '/docs/index', '/docs/..%2f..%2fpackage']) expect((await request.get(address)).status()).toBe(404);
  await page.goto('/docs/install');
  await expect(page.getByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/docs/editors');
});

test('the documentation gives commands for the reader’s terminal', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', locale: 'en-US' }), page = await context.newPage();
  await page.goto('/docs/api');
  const codes = page.getByLabel('Code', { exact: true });
  await expect(codes.first()).toContainText('Invoke-RestMethod');
  await page.getByRole('tab', { name: 'Command Prompt' }).last().click();
  await expect(codes.first()).toContainText('curl');
  await expect(codes.first()).not.toContainText('\\\n');
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Command Prompt' }).first()).toHaveAttribute('aria-selected', 'true');
  await context.close();
});

test('a key for a WakaTime tool comes with its settings', async ({ page }) => {
  await signIn(page);
  await page.goto('/app/settings/access');
  await page.getByRole('button', { name: 'New key' }).click();
  await page.getByLabel('Name').fill('Vim');
  await page.getByRole('button', { name: /What it’s for/ }).click();
  await page.getByRole('option', { name: 'A tool made for WakaTime' }).click();
  await page.getByRole('button', { name: 'Create the key' }).click();
  const settings = page.getByRole('dialog').locator('code');
  await expect(settings).toContainText('/api/wakatime/v1');
  await expect(settings).toContainText(/api_key = [0-9a-f]{8}-[0-9a-f]{4}-4/);
  await expect(settings).toContainText('hide_project_folder = true');
});
