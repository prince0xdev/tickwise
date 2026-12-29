import type { Category } from '@tickwise/core';

/** Ce que Tickwise retient d'une page. Ni l'adresse complète, ni le titre, ni le contenu. */
export interface Visit {
  /** Le site, tel que la personne l'a écrit dans sa liste. */
  site: string;
  project: string | null;
  category: Category;
}

/** Proposés au départ. Aucun n'est mesuré sans l'accord de la personne. */
export const SUGGESTED = ['github.com', 'gitlab.com', 'stackoverflow.com', 'developer.mozilla.org', 'npmjs.com', 'localhost'];

/** Pages qui ressemblent à un compte, mais n'en sont pas un (par site pour éviter les collisions). */
const COMMON_NOT_OWNERS = [
  'about', 'account', 'admin', 'apps', 'codespaces', 'collections', 'contact', 'customer-stories', 'dashboard', 'enterprise', 'events', 'explore', 'features', 'groups', 'help', 'issues',
  'login', 'logout', 'marketplace', 'new', 'notifications', 'organizations', 'orgs', 'pricing', 'profile', 'projects', 'pulls', 'readme', 'search', 'security', 'settings', 'signup', 'site',
  'sponsors', 'stars', 'team', 'topics', 'trending', 'users', '-',
];
const NOT_OWNERS: Record<string, ReadonlySet<string>> = {
  'github.com': new Set([...COMMON_NOT_OWNERS, 'copilot']),
  'gitlab.com': new Set(COMMON_NOT_OWNERS),
  'bitbucket.org': new Set([...COMMON_NOT_OWNERS, 'workspaces']),
  'codeberg.org': new Set([...COMMON_NOT_OWNERS, 'repo', 'user']),
};
const FORGES = new Set(['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org']);
const ADDRESS = /^(\d{1,3}(\.\d{1,3}){3}|\[[\da-f:]+\])$/;

/** « https://www.GitHub.com/x » devient « github.com ». Renvoie `null` si ce n'est pas un site. */
export function normalizeSite(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    return host === 'localhost' || ADDRESS.test(host) || /^([\p{L}\d_-]+\.)+[\p{L}\d-]{2,}$/u.test(host) ? host : null;
  } catch { return null; }
}

/** Accès demandé au navigateur pour ce site, et pour lui seul. */
export function originOf(site: string): string {
  return site.includes('.') && !ADDRESS.test(site) ? `*://*.${site}/*` : `*://${site}/*`;
}

/** Accès au serveur Tickwise. Un motif n'a pas de port : Firefox le refuse. */
export function serverOrigin(server: string): string {
  const url = new URL(server);
  return `${url.protocol}//${url.hostname}/*`;
}

/** Le site de la liste qui couvre cette adresse, le plus précis d'abord. */
export function measuredSite(host: string, sites: readonly string[]): string | null {
  return sites.filter((site) => host === site || (site.includes('.') && !ADDRESS.test(site) && host.endsWith(`.${site}`))).sort((a, b) => b.length - a.length)[0] ?? null;
}

/** Lit une adresse sur le poste et n'en garde que le site, le projet et le genre de travail. */
export function visitOf(address: string, sites: readonly string[]): Visit | null {
  let url: URL;
  try { url = new URL(address); } catch { return null; }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const site = measuredSite(host, sites);
  if (!site) return null;
  if (!FORGES.has(host)) return { site, project: null, category: 'browsing' };
  const review = /\/(pull|pull-requests|pulls|-\/merge_requests)\/\d+/.test(url.pathname);
  return { site, project: projectOf(host, url.pathname), category: review ? 'code_reviewing' : 'browsing' };
}

function projectOf(host: string, pathname: string): string | null {
  // GitLab range ses projets dans des groupes : le projet est juste avant « /-/ ».
  const [before = '', after] = host === 'gitlab.com' ? pathname.split('/-/') : [pathname];
  const parts = before.split('/').filter(Boolean);
  if (parts.length < 2 || NOT_OWNERS[host]?.has(parts[0]!.toLowerCase())) return null;
  if (host === 'gitlab.com' && after === undefined && parts.length > 2) return null;
  const name = (host === 'gitlab.com' ? parts.at(-1)! : parts[1]!).replace(/\.git$/, '');
  return /^[\w.-]{1,100}$/.test(name) ? name : null;
}
