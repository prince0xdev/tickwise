import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reminders } from './news.mjs';

test('reminds the author to tell people what changed', () => {
  assert.equal(reminders(['apps/web/components/ui.tsx']).length, 1);
  assert.equal(reminders(['apps/jetbrains/src/main/kotlin/A.kt', 'CHANGELOG.md']).length, 0);
  assert.equal(reminders(['apps/jetbrains/src/test/kotlin/A.kt', 'packages/core/test/core.test.ts', 'docs/status.md']).length, 0);
  assert.match(reminders(['ROADMAP.md'])[0], /ROADMAP\.fr\.md/);
  assert.equal(reminders(['ROADMAP.md', 'ROADMAP.fr.md']).length, 0);
});
