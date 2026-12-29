import { type Locale, locale } from '@tickwise/core';

export const LOCALE_COOKIE = 'tickwise_langue';
export const LANGUAGES: Record<Locale, string> = { fr: 'Français', en: 'English' };
export const otherLocale = (): Locale => (locale() === 'fr' ? 'en' : 'fr');

/** Garde la langue un an sur ce navigateur, puis recharge la page dans cette langue. */
export function changeLocale(next: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}
