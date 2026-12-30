import type { Category } from '@tickwise/core';

/** What Tickwise keeps from a page. Never the full address, the title or the content. */
export interface Visit {
  /** The site, as written in the person's list. */
  site: string;
  project: string | null;
  category: Category;
}

/** Suggested at first. None is measured without the person's agreement. */
export const SUGGESTED = ['github.com', 'gitlab.com', 'stackoverflow.com', 'developer.mozilla.org', 'npmjs.com', 'localhost'];

/** Pages that look like an account but aren't one (per site, to avoid collisions). */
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

/** "https://www.GitHub.com/x" becomes "github.com". Returns `null` if it isn't a site. */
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

/** The access asked from the browser, for this site alone. */
export function originOf(site: string): string {
  return site.includes('.') && !ADDRESS.test(site) ? `*://*.${site}/*` : `*://${site}/*`;
}

/** Access to the Tickwise server. A pattern has no port: Firefox refuses it. */
export function serverOrigin(server: string): string {
  const url = new URL(server);
  return `${url.protocol}//${url.hostname}/*`;
}

/** The site of the list that covers this address, most precise first. */
export function measuredSite(host: string, sites: readonly string[]): string | null {
  return sites.filter((site) => host === site || (site.includes('.') && !ADDRESS.test(site) && host.endsWith(`.${site}`))).sort((a, b) => b.length - a.length)[0] ?? null;
}

/** Reads an address on the computer and only keeps the site, the project and the kind of work. */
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
  // GitLab puts its projects in groups: the project comes right before "/-/".
  const [before = '', after] = host === 'gitlab.com' ? pathname.split('/-/') : [pathname];
  const parts = before.split('/').filter(Boolean);
  if (parts.length < 2 || NOT_OWNERS[host]?.has(parts[0]!.toLowerCase())) return null;
  if (host === 'gitlab.com' && after === undefined && parts.length > 2) return null;
  const name = (host === 'gitlab.com' ? parts.at(-1)! : parts[1]!).replace(/\.git$/, '');
  return /^[\w.-]{1,100}$/.test(name) ? name : null;
}
