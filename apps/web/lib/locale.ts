import { type Locale, locale } from '@tickwise/core';

export const LOCALE_COOKIE = 'tickwise_language';
export const LANGUAGES: Record<Locale, string> = { fr: 'Français', en: 'English' };
export const otherLocale = (): Locale => (locale() === 'fr' ? 'en' : 'fr');

/** Keeps the language for a year in this browser, then reloads the page in that language. */
export function changeLocale(next: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
