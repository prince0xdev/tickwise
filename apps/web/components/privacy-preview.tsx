import { words, t } from '@tickwise/core';
import type { Privacy } from '@tickwise/core';
import { previewPrivacy } from '@/lib/view';

const NAMES: Record<string, string> = words({ entity: 'File', project: 'Project', branch: 'Branch', language: 'Language', editor: 'Editor', machine: 'Machine' });

/** The same masking function as the extension: the preview shows what really leaves. */
export function PrivacyPreview({ privacy }: { privacy: Privacy }) {
  const lines = previewPrivacy(privacy);
  return (
    <div className="panel" aria-live="polite">
      <h3 className="text-lg">{t('What leaves your computer')}</h3>
      {lines ? (
        <dl className="mt-5">
          {lines.map(({ key, before, after }) => (
            <div key={key} className="grid gap-x-6 border-t border-border py-3 sm:grid-cols-[6rem_1fr]">
              <dt className="text-muted">{NAMES[key]}</dt>
              <dd className="mono min-w-0 [overflow-wrap:anywhere]">
                {after !== before && <span className="block text-muted line-through"><span className="sr-only">{t('Before hiding: ')}</span>{before}</span>}
                <span className={after !== before ? 'rounded-md bg-peach box-decoration-clone px-1.5 py-0.5 font-bold' : ''}>{after ?? t('not sent')}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-5 border-t border-border pt-5 text-lg"><strong>{t('Nothing.')}</strong>{t(' This file is in an excluded folder.')}</p>}
      <p className="mt-4 text-muted">{t('Your code, prompts and keystrokes never leave.')}</p>
    </div>
  );
}
