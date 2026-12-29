import 'server-only';

export const SESSION_COOKIE = 'tickwise_session';

export function apiUrl(): string | null {
  const value = process.env.TICKWISE_API_URL?.trim();
  return value ? value.replace(/\/+$/, '') : null;
}

/** Sans adresse d'API, le site montre des données de démonstration. */
export function isDemo(): boolean {
  return apiUrl() === null;
}

/** Compte affiché sur la page de connexion. Seul `pnpm demo` le donne : ne jamais y mettre un vrai compte. */
export function demoAccount(): { email: string; password: string } | null {
  const [email, password] = process.env.TICKWISE_DEMO_ACCOUNT?.split(':') ?? [];
  return email && password ? { email, password } : null;
}

/** Refuse les écritures qui viennent d'un autre site. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Le site est servi sans https, sur un réseau local par exemple. Un cookie « secure » y serait refusé, et la connexion impossible. */
export function isPlainHttp(request: Request): boolean {
  return request.headers.get('origin')?.startsWith('http://') ?? false;
}
