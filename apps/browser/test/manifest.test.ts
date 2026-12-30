import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
beforeAll(() => { execFileSync(process.execPath, ['build.mjs', '--production'], { cwd: root }); }, 60_000);

for (const target of ['chrome', 'firefox']) it(`${target}: no access by default, no script in the pages`, () => {
  const manifest = JSON.parse(readFileSync(`${root}/dist/${target}/manifest.json`, 'utf8'));
  expect(manifest.permissions).toEqual(['activeTab', 'alarms', 'idle', 'storage']);
  // A single pattern: with "http" and "https" apart, Chrome refuses to ask for "*://site/*".
  expect(manifest.optional_host_permissions).toEqual(['*://*/*']);
  expect(manifest.host_permissions ?? manifest.content_scripts ?? manifest.externally_connectable).toBeUndefined();
  for (const file of [...Object.values(manifest.icons) as string[], 'popup.html', 'popup.js', 'options.html', 'options.js', 'style.css', 'background.js']) expect(existsSync(`${root}/dist/${target}/${file}`), file).toBe(true);
  // Nothing comes from the Internet: fonts and scripts are in the package.
  expect(readFileSync(`${root}/dist/${target}/style.css`, 'utf8')).not.toMatch(/url\(["']?https?:|@import/);
  for (const language of readdirSync(`${root}/dist/${target}/_locales`)) expect(JSON.parse(readFileSync(`${root}/dist/${target}/_locales/${language}/messages.json`, 'utf8')).description.message.length).toBeLessThanOrEqual(132);
});
