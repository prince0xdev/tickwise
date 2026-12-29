'use client';

import { t } from '@tickwise/core';
import { Button } from '@heroui/react';
import { LinkButton } from '@/components/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="page grid min-h-dvh content-center justify-items-start gap-6">
      <h1 className="title">{t('Cette page a eu un problème.')}</h1>
      <p className="max-w-prose text-muted">{t('Tes données ne sont pas touchées. Réessaie, ou reviens à l’accueil.')}</p>
      <div className="flex flex-wrap gap-3"><Button onPress={reset}>{t('Réessayer')}</Button><LinkButton href="/app" variant="outline">{t('Revenir à l’accueil')}</LinkButton></div>
    </main>
  );
}
