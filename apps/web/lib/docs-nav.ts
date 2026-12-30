import { words } from '@tickwise/core';

export interface ApiField { name: string; type: string; required: boolean; about?: string }
export interface ApiRoute { method: string; path: string; about: string; version: string; access: string; params: ApiField[]; body: ApiField[] }
export interface ApiGroup { name: string; routes: ApiRoute[] }

/** The order of the menu. Each page is a file in `content/docs/en`, with its French in `content/docs/fr`. */
export const DOC_GROUPS = words([
  { title: 'Get started', pages: ['index', 'install', 'editors', 'agents', 'website'] },
  { title: 'Understand', pages: ['time', 'privacy', 'sharing'] },
  { title: 'Connect and build', pages: ['integrations', 'api', 'api-reference', 'add-an-agent'] },
  { title: 'Host', pages: ['self-hosting', 'troubleshooting'] },
  { title: 'The project', pages: ['roadmap', 'whats-new', 'contributing'] },
]);
/** These pages end with a file from the root of the repository, read as it is: there is no copy to keep up to date. */
export const ROOT_FILES: Record<string, { en: string; fr: string }> = {
  roadmap: { en: 'ROADMAP.md', fr: 'ROADMAP.fr.md' },
  'whats-new': { en: 'CHANGELOG.md', fr: 'CHANGELOG.md' },
};
export const docHref = (id: string) => (id === 'index' ? '/docs' : `/docs/${id}`);
export const DOC_PAGES = DOC_GROUPS.flatMap((group) => group.pages).map((id) => ({ id, href: docHref(id) }));
