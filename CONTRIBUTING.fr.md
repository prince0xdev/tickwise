# Contribuer à Tickwise

[English](CONTRIBUTING.md) | Français

Merci d'être là. Tu peux écrire tes issues et tes pull requests en français ou en anglais.

## Installer

Il faut Node.js 22 ou plus et pnpm 10.

```bash
git clone https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm dev
```

| Commande | Effet |
| --- | --- |
| `pnpm dev` | Le site avec des données d'exemple intégrées, sans serveur |
| `pnpm demo` | Le site branché sur le serveur de test |
| `pnpm demo:vscode` | Construit l'extension et l'installe dans ton éditeur |
| `pnpm dev:api` | Le serveur de test seul, sur le port 8000 |
| `pnpm test` | Tous les tests |
| `pnpm typecheck` | La vérification des types |
| `pnpm build` | Construit le site et l'extension |
| `pnpm package:vscode` | Crée `apps/vscode/dist/tickwise.vsix` |
| `pnpm demo:browser` | Construit l'extension de navigateur et explique comment la charger |

## Quelle branche ?

- **`main`**, c'est le projet. Pars d'elle et ouvre ta pull request vers elle.
- **`demo`**, c'est `main` plus le dossier `data/` des données d'exemple. Vise-la seulement pour améliorer ces données. Elle reçoit `main` par fusion et n'y revient jamais.

## Envoyer un changement

1. Pour un gros changement, ouvre d'abord une issue pour se mettre d'accord.
2. Crée une branche qui dit le travail, par exemple `fix-offline-queue`.
3. Ajoute un test si le comportement change.
4. Lance `pnpm typecheck`, `pnpm test` et `pnpm build`.
5. Ouvre la pull request, avec des captures si l'interface change.

## Les règles qui protègent le projet

- L'orange est toujours le travail humain. Le bleu est toujours celui des agents.
- Ne jamais envoyer ni garder le code, les prompts ou les frappes. Le masquage se fait sur le poste, avant l'envoi.
- Une ligne dont l'auteur n'est pas sûr est « inconnue », jamais donnée à l'IA par défaut.
- Une route de l'API change d'abord dans `packages/contract/openapi.yaml`, puis dans le code.
- Chaque texte visible existe en français et en anglais. Écris le français dans `t('…')`, ou `words({…})` pour une constante, puis ajoute l'anglais dans le `english.ts` le plus proche. Un test liste les oublis.
- L'interface est originale. Ne copie pas les écrans, les textes ou le logo d'un autre produit.
- Les auteurs des commits sont des personnes. N'ajoute pas un outil d'IA comme auteur ou coauteur.
- Ne commite jamais un mot de passe, une clé ou un fichier `.env`.

Les règles d'interface sont dans [docs/interface.md](docs/interface.md).

## Travailler sur l'API

L'API Laravel va dans `apps/api`. Le contrat fait foi, et `tools/mock-api.mjs` montre le comportement que le site et l'extension attendent. Les fichiers JSON de la branche `demo` peuvent nourrir ses seeders : voir [docs/donnees-de-base.md](docs/donnees-de-base.md).

## Licence de ton travail

Ta contribution est publiée sous la licence du dossier qu'elle touche : MIT pour `apps/vscode`, `apps/browser`, `packages/core` et `packages/contract`, AGPL-3.0 pour le reste. Tu gardes tes droits d'auteur.

Chaque participant suit le [code de conduite](CODE_OF_CONDUCT.md).
