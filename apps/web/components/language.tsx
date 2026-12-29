'use client';

import { Languages } from 'lucide-react';
import { Button } from '@heroui/react';
import { changeLocale, LANGUAGES, otherLocale } from '@/lib/locale';

/** Passe à l'autre langue. Son nom est écrit dans cette langue, pour que la bonne personne le reconnaisse. */
export function LanguageButton({ className = '' }: { className?: string }) {
  const next = otherLocale();
  return <Button variant="ghost" lang={next} onPress={() => changeLocale(next)} className={className}><Languages size={17} aria-hidden="true" />{LANGUAGES[next]}</Button>;
}
