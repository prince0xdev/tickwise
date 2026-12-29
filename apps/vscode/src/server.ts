import { t } from '@tickwise/core';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/;

/** Nettoie l'adresse saisie. Renvoie `null` si elle est inutilisable. */
export function normalizeServer(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (url.username || url.password) return null;
    return (url.origin + url.pathname).replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  } catch { return null; }
}

/** Vrai si la clé circulerait en clair sur un réseau. */
export function isInsecure(server: string): boolean {
  const url = new URL(server);
  return url.protocol === 'http:' && !LOCAL.test(url.hostname);
}

/** Page d'approbation, avec le code déjà rempli. Refuse tout ce qui n'est pas une page web. */
export function approvalUrl(verificationUri: string, code: string): string {
  const url = new URL(verificationUri);
  if (!/^https?:$/.test(url.protocol)) throw new Error(t('L’adresse d’approbation du serveur est invalide.'));
  url.searchParams.set('code', code);
  return url.toString();
}
