/**
 * La langue de l'interface. Le français écrit dans le code sert de clé, l'anglais vient des dictionnaires.
 * Une phrase sans traduction reste en français : un test refuse donc les oublis.
 */
import { ENGLISH } from './english.ts';

export type Locale = 'fr' | 'en';

const english = new Map(Object.entries(ENGLISH));
let read: () => Locale = () => 'fr';

/** Dit où lire la langue : la page, la requête ou VS Code. */
export function readLocaleFrom(reader: () => Locale): void { read = reader; }
export function addEnglish(dictionary: Record<string, string>): void { for (const [french, text] of Object.entries(dictionary)) english.set(french, text); }

export const locale = (): Locale => read();
/** Langue et pays, pour les dates et les nombres. */
export const localeTag = (): string => (read() === 'en' ? 'en-GB' : 'fr-FR');

/** « en-US,en;q=0.9 » devient « en ». Sans indication, le français. Toute autre langue lit l'anglais. */
export function pickLocale(header: string | null | undefined): Locale {
  const wanted = (header ?? '').toLowerCase().split(',').map((part) => part.trim().slice(0, 2));
  return wanted.find((code): code is Locale => code === 'fr' || code === 'en') ?? (wanted[0] && wanted[0] !== '*' ? 'en' : 'fr');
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

/** Traduit une phrase et remplit ses trous : `t('Supprimer {0} ?', nom)`. */
export function t(text: string, ...values: unknown[]): string { return translate(read(), text, ...values); }

/** Pour les constantes : chaque texte est traduit au moment où on le lit, pas au chargement du fichier. */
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
