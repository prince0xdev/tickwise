import type { Privacy } from '@tickwise/core';
import { previewPrivacy } from '@/lib/view';

const NAMES: Record<string, string> = { entity: 'Fichier', project: 'Projet', branch: 'Branche', language: 'Langage', editor: 'Éditeur' };

/** Même fonction de masquage que l'extension : l'aperçu montre ce qui part vraiment. */
export function PrivacyPreview({ privacy }: { privacy: Privacy }) {
  const lines = previewPrivacy(privacy);
  return (
    <div className="bg-white p-6 sm:p-8" aria-live="polite">
      <h3 className="text-xl">Ce qui part de ta machine</h3>
      {lines ? (
        <dl className="mt-5">
          {lines.map(({ key, before, after }) => (
            <div key={key} className="grid gap-x-6 border-t border-border py-3 sm:grid-cols-[6rem_1fr]">
              <dt className="text-muted">{NAMES[key]}</dt>
              <dd className="mono min-w-0 [overflow-wrap:anywhere]">
                {after !== before && <span className="block text-muted line-through"><span className="sr-only">Avant masquage : </span>{before}</span>}
                <span className={after !== before ? 'bg-peach box-decoration-clone px-1.5 py-0.5 font-bold' : ''}>{after ?? 'non envoyée'}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-5 border-t border-border pt-5 text-lg"><strong>Rien.</strong> Ce fichier est dans un dossier exclu.</p>}
      <p className="mt-4 text-muted">Le contenu du code, tes prompts et tes frappes ne partent jamais.</p>
    </div>
  );
}
