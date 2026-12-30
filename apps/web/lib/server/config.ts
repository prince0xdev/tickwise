import 'server-only';

export const SESSION_COOKIE = 'tickwise_session';
/** Lives ten minutes, between leaving for GitHub and coming back. */
export const GITHUB_COOKIE = 'tickwise_github';

export function apiUrl(): string | null {
  const value = process.env.TICKWISE_API_URL?.trim();
  return value ? value.replace(/\/+$/, '') : null;
}

/** Without an API address, the website shows sample data. */
export function isDemo(): boolean {
  return apiUrl() === null;
}

/** Account shown on the sign-in page. Only `pnpm demo` gives it: never put a real account there. */
export function demoAccount(): { email: string; password: string } | null {
  const [email, password] = process.env.TICKWISE_DEMO_ACCOUNT?.split(':') ?? [];
  return email && password ? { email, password } : null;
}

/** Refuses writes that come from another site. */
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

/** The website is served without https, on a local network for example. A "secure" cookie would be refused, and signing in impossible. */
export function isPlainHttp(request: Request): boolean {
  return request.headers.get('origin')?.startsWith('http://') ?? false;
}
