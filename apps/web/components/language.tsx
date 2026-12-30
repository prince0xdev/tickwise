'use client';

import { Languages } from 'lucide-react';
import { Button } from '@heroui/react';
import { changeLocale, LANGUAGES, otherLocale } from '@/lib/locale';

/** Switches to the other language. Its name is written in that language, so the right person recognizes it. */
export function LanguageButton({ className = '' }: { className?: string }) {
  const next = otherLocale();
  return <Button variant="ghost" lang={next} onPress={() => changeLocale(next)} className={className}><Languages size={17} aria-hidden="true" />{LANGUAGES[next]}</Button>;
}
