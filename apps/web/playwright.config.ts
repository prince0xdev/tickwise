import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/** Own ports, so the tests can run next to `pnpm demo`. */
const SITE = 'http://localhost:3110', API = 'http://127.0.0.1:8110';
/** Some machines already have a browser. Everywhere else, `pnpm exec playwright install chromium` gets it. */
const browser = process.env.CHROMIUM_PATH;
if (browser && !existsSync(browser)) throw new Error(`CHROMIUM_PATH does not exist: ${browser}`);
const use = { launchOptions: browser ? { executablePath: browser } : {} };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // No retry: a test that passes the second time hides a real problem.
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: SITE, locale: 'en-US', timezoneId: 'Europe/Paris', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 860 }, ...use } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...use } },
  ],
  webServer: [
    { command: 'node ../../tools/mock-api.mjs', url: `${API}/api/v1/me`, env: { PORT: '8110', TICKWISE_SITE_URL: SITE } },
    { command: 'pnpm exec next start --port 3110', url: `${SITE}/connexion`, env: { TICKWISE_API_URL: API, TICKWISE_DEMO_ACCOUNT: 'demo@tickwise.test:tickwise', TZ: 'Europe/Paris' } },
  ],
});
