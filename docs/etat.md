# État du projet

Mis à jour le 29 décembre 2026.

## Fait

- **`packages/core`** : terminé pour cette étape. 18 tests passent, types valides.
- **Contrat API** : `openapi.yaml` valide avec Redocly, sans erreur. Aucune route n'est codée côté serveur.
- **Socle du site** : thème HeroUI, polices, session par cookie, relais vers l'API, source de données (démo et vraie API), période dans l'URL.

Le socle du site n'a **jamais été lancé ni compilé**. `pnpm --filter @tickwise/web typecheck` échoue encore, car `components/providers.tsx` n'existe pas.

## À faire ensuite, dans l'ordre

1. Créer `apps/web/components/providers.tsx`. Il exporte `Providers` (prop `demo: boolean`) et `useSource()`, qui renvoie `{ source, demo }`. Il crée `DemoSource` ou `ApiSource` et place `Toast.Provider`.
2. Vérifier `server-only` : l'installer si la compilation le demande.
3. Coder les composants, puis les écrans décrits dans `interface.md`.
4. Écrire `tools/mock-api.mjs`, appelé par `pnpm dev:api` : un petit serveur qui suit le contrat, pour tester le site et l'extension sans Laravel.
5. Coder l'extension VS Code. Il n'y a pour l'instant qu'un `package.json` minimal et l'icône.
6. Tester : build de production, captures à 1440 et 390 px, clavier, extension contre le serveur de test.
7. Coder l'API Laravel v0.1, soit 45 routes.

## Décisions ouvertes

- Nom définitif, licence (proposition : AGPL-3.0 pour l'API et le web, MIT pour l'extension et les paquets), instance publique ou non, hébergement du web (Heroku ou Vercel).
- Heroku est en maintenance, sans nouvelles fonctions, depuis février 2026. Garder des images Docker standard.
- Anglais prévu par le cahier des charges dès la v0.1 : l'interface est écrite en français pour l'instant.
- Logo : les fichiers de `docs/brand/*.svg` font foi. Les images de `docs/brand/images` montrent une variante au bloc bleu trop large.
