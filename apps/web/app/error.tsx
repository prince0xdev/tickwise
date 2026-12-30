'use client';

import { t } from '@tickwise/core';
import { Button } from '@heroui/react';
import { LinkButton } from '@/components/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="page grid min-h-dvh content-center justify-items-start gap-6">
      <h1 className="title">{t('This page ran into a problem.')}</h1>
      <p className="max-w-prose text-muted">{t('Your data isn’t affected. Try again, or go back home.')}</p>
      <div className="flex flex-wrap gap-3"><Button onPress={reset}>{t('Try again')}</Button><LinkButton href="/app" variant="outline">{t('Back to home')}</LinkButton></div>
    </main>
  );
}
