'use client';

import Link from 'next/link';
import { t } from '@tickwise/core';

export default function NotFound() {
  return <main className="page grid min-h-dvh content-center justify-items-start gap-6"><h1 className="text-[clamp(3rem,10vw,8rem)] tracking-[-0.05em]">{t('Cette page n’existe pas.')}</h1><Link href="/app" className="text-xl font-semibold underline underline-offset-4">{t('Revenir à l’accueil')}</Link></main>;
}
