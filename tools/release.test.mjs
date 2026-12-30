import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { files, latest, link, notes, problems, thanks, versions } from './release.mjs';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const found = { 'a/package.json': '0.2.0' };

test('every part has the same version', () => {
  assert.equal(new Set(Object.values(versions())).size, 1, JSON.stringify(versions()));
});

test('a version is only published when everything says so', () => {
  assert.deepEqual(problems('v0.2.0', { changelog: '# C\n\n## v0.2.0\n', found }), []);
  assert.deepEqual(problems('v0.2.0-preview.3', { changelog: '# C\n\n## v0.2.0-preview.3\n', found }), []);
  assert.match(problems('v0.3.0', { changelog: '## v0.3.0', found })[0], /a\/package\.json says 0\.2\.0/);
  assert.match(problems('v0.2.0', { changelog: '## Unreleased\n\n## v0.2.0', found })[0], /must start with/);
  for (const wrong of ['0.2.0', 'v0.2', 'v0.2.0; rm -rf /', 'v0.2.0-beta']) assert.match(problems(wrong, { changelog: '', found })[0], /isn't a version/);
  assert.equal(latest('## Unreleased\n\n## v0.1.0'), null);
});

test('the page of a version names each file, and opens filled in', () => {
  const tag = 'v0.1.0-preview.1', url = new URL(link(tag, changelog));
  for (const { name } of files(tag)) assert.ok(notes(tag, changelog).includes(name), name);
  assert.equal(url.searchParams.get('body'), notes(tag, changelog));
  assert.equal(url.searchParams.get('prerelease'), '1');
  assert.equal(new URL(link('v1.0.0', '')).searchParams.get('prerelease'), null);
  assert.ok(link(tag, changelog).length < 8000);
});

test('the page of a version thanks the people of this version', () => {
  const text = '## v2.0.0\n\n- One. Thanks to @ada.\n- Two. Thanks to @ada and @bob-b.\n- Three.\n\n## v1.0.0\n\n- Old. Thanks to @cleo.\n';
  assert.deepEqual([...thanks(text, 'v2.0.0')], [['@ada', ['One.', 'Two.']], ['@bob-b', ['Two.']]]);
  assert.match(notes('v2.0.0', text), /## Thank you[^]*- @ada\n  - One\.\n  - Two\.\n- @bob-b/);
  assert.doesNotMatch(notes('v3.0.0', text), /Thank you/);
  assert.deepEqual([...thanks(changelog, 'v0.1.0-preview.1').keys()].sort(), ['@COCOUVI', '@rajatkolhapure', '@wakashegepromax']);
});

test('the workflow only publishes from the page a person opened', () => {
  const workflow = readFileSync(new URL('../.github/workflows/release.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^on:\n  release:\n    types: \[published\]\n/m);
  assert.doesNotMatch(workflow, /run:.*\$\{\{/);
});
