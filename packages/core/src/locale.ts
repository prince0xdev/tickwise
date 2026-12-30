/**
 * The interface's language. The French in the code is the key, English comes from the dictionaries.
 * A sentence without a translation stays in French, so a test refuses missing ones.
 */
import { ENGLISH } from './english.ts';

export type Locale = 'fr' | 'en';

const english = new Map(Object.entries(ENGLISH));
let read: () => Locale = () => 'fr';

/** Says where to read the language: the page, the request or VS Code. */
export function readLocaleFrom(reader: () => Locale): void { read = reader; }
export function addEnglish(dictionary: Record<string, string>): void { for (const [french, text] of Object.entries(dictionary)) english.set(french, text); }

export const locale = (): Locale => read();
/** Language and country, for dates and numbers. */
export const localeTag = (): string => (read() === 'en' ? 'en-GB' : 'fr-FR');

/** "fr-CA,fr;q=0.9" becomes "fr". English for any other language, and when nothing is said. */
export function pickLocale(header: string | null | undefined): Locale {
  const wanted = (header ?? '').toLowerCase().split(',').map((part) => part.trim().slice(0, 2));
  return wanted.find((code): code is Locale => code === 'fr' || code === 'en') ?? 'en';
}

export function translate(language: Locale, text: string, ...values: unknown[]): string {
  const key = text.trim();
  const found = language === 'en' ? english.get(key) : undefined;
  const sentence = found === undefined ? text : text.replace(key, () => found);
  return sentence.replace(/\{(\d+)\}/g, (hole, index) => {
    if (Number(index) >= values.length) return hole;
    const value = values[Number(index)];
    return value === null || value === undefined || typeof value === 'boolean' ? '' : String(value);
  });
}

/** Translates a sentence and fills its holes: `t('Supprimer {0} ?', name)`. */
export function t(text: string, ...values: unknown[]): string { return translate(read(), text, ...values); }

/** For constants: each text is translated when it is read, not when the file loads. */
export function words<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return value;
  const out = (Array.isArray(value) ? [] : {}) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') Object.defineProperty(out, key, { get: () => t(item), enumerable: true, configurable: true });
    else out[key] = words(item);
  }
  return out as T;
}
