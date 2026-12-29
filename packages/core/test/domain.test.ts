import { expect, it } from 'vitest';
import { applyPrivacy, DEFAULT_PRIVACY, type Heartbeat } from '../src/index.ts';

const visit: Heartbeat = { id: 'a', entity: 'client.example.com', type: 'domain', time: 1, project: 'secret', category: 'browsing' };

it('cache un site en entier, sans laisser sa fin', () => {
  expect(applyPrivacy(visit, { ...DEFAULT_PRIVACY, hide_file_names: true, hide_project_names: true })).toMatchObject({ entity: 'masqué', project: 'Projet masqué' });
  expect(applyPrivacy(visit, DEFAULT_PRIVACY)).toMatchObject({ entity: 'client.example.com', project: 'secret' });
  expect(applyPrivacy(visit, { ...DEFAULT_PRIVACY, exclude: ['example'] })).toBeNull();
});
