/**
 * Reads the files of a pull request, one per line, and reminds its author when people wouldn't hear about the change.
 * The documentation shows CHANGELOG.md and ROADMAP.md as they are: they must follow the code.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PRODUCT = /^(apps\/web\/(app|components|lib)\/|apps\/[^/]+\/(src|lua|plugin)\/|packages\/[^/]+\/(src\/|openapi)|Dockerfile$|compose\.yaml$)/;
const TESTS = /(^|\/)(test|tests|e2e)\/|\.test\.\w+$/;

export function reminders(files) {
  const changed = new Set(files), found = [];
  if (files.some((file) => PRODUCT.test(file) && !TESTS.test(file)) && !changed.has('CHANGELOG.md')) found.push('The product changes but CHANGELOG.md doesn’t. If people will notice, add a line: the documentation shows it at /docs/whats-new.');
  if (changed.has('ROADMAP.md') !== changed.has('ROADMAP.fr.md')) found.push('ROADMAP.md and ROADMAP.fr.md go together: change both.');
  return found;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const text of reminders(readFileSync(0, 'utf8').split('\n').filter(Boolean))) console.log(`::warning title=Keep everyone up to date::${text}`);
}
