import { t } from './locale.ts';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/;

/** Cleans up the typed address. Returns `null` if it can't be used. */
export function normalizeServer(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (url.username || url.password) return null;
    return (url.origin + url.pathname).replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  } catch { return null; }
}

/** True if the key would travel unencrypted over a network. */
export function isInsecure(server: string): boolean {
  const url = new URL(server);
  return url.protocol === 'http:' && !LOCAL.test(url.hostname);
}

/** The approval page, with the code already filled in. Refuses anything that isn't a web page. */
export function approvalUrl(verificationUri: string, code: string): string {
  const url = new URL(verificationUri);
  if (!/^https?:$/.test(url.protocol)) throw new Error(t('L’adresse d’approbation du serveur est invalide.'));
  url.searchParams.set('code', code);
  return url.toString();
}
