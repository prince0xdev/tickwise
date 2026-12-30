# Contribuer à Tickwise

[English](CONTRIBUTING.md) | Français

Merci d'être là. Tu peux écrire tes issues et tes pull requests en français ou en anglais.

## Trouver quoi faire

- Les [bonnes premières issues](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) sont petites. Elles disent où regarder, quoi changer et comment vérifier.
- [On cherche de l'aide](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22) sur des sujets plus gros. Décris ton plan en commentaire avant de commencer.
- [Sans code](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22) : essayer, écrire, traduire.

Laisse un commentaire sur l'issue que tu veux, pour éviter de faire le travail à deux. Si tu arrêtes, dis-le simplement : personne ne t'en voudra. Tu es bloqué ? Demande dans l'issue, ou ouvre une pull request en brouillon.

Les issues sont en anglais, avec un court résumé en français.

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
| `pnpm test` | Tous les tests, sauf ceux des écrans |
| `pnpm test:e2e` | Compile le site, puis essaie les écrans principaux dans un vrai navigateur, en taille ordinateur et téléphone |
| `pnpm typecheck` | La vérification des types |
| `pnpm docs:api` | Met à jour la liste des routes de la documentation, après un changement du contrat |
| `pnpm build` | Construit le site et l'extension |
| `pnpm package:vscode` | Crée `apps/vscode/dist/tickwise.vsix` |
| `pnpm demo:jetbrains` | Construit le plugin JetBrains et explique comment l'installer. Il faut Java 21 |
| `pnpm demo:neovim` | Construit le plugin Neovim et explique comment le charger |
| `pnpm demo:browser` | Construit l'extension de navigateur et explique comment la charger |

## Quelle branche ?

- **`main`**, c'est le projet. Pars d'elle et ouvre ta pull request vers elle.
- **`demo`**, c'est `main` plus le dossier `data/` des données d'exemple. Vise-la seulement pour améliorer ces données. Elle reçoit toute seule chaque envoi sur `main` (`.github/workflows/demo.yml`) et n'y revient jamais.

## Envoyer un changement

1. Pour un gros changement, ouvre d'abord une issue pour se mettre d'accord.
2. Crée une branche qui dit le travail, par exemple `fix-offline-queue`.
3. Ajoute un test si le comportement change.
4. Lance `pnpm typecheck`, `pnpm test` et `pnpm build`.
5. Préviens les autres : ajoute une ligne en anglais sous la date du jour dans `CHANGELOG.md`. Si une fonction avance, change son statut dans `ROADMAP.md` et `ROADMAP.fr.md`. La documentation montre ces fichiers tels quels. Si quelque chose marche autrement, mets à jour sa page dans `apps/web/content/docs`.
6. Ouvre la pull request, avec des captures si l'interface change. Écris `Fixes #12` avec le numéro de l'issue : elle se fermera toute seule.

Pour lancer les tests d'une seule partie : `pnpm --filter tickwise test` (VS Code), `pnpm --filter @tickwise/browser test`, `pnpm --filter @tickwise/neovim test` (une partie est sautée si Neovim n'est pas installé), `pnpm --filter @tickwise/web test`, `pnpm --filter @tickwise/core test`, ou `node --test tools/*.test.mjs` pour le serveur de test.

Les tests des écrans demandent un navigateur, une seule fois : `pnpm --filter @tickwise/web exec playwright install chromium`. Pour utiliser le tien, donne son chemin dans `CHROMIUM_PATH`. Ils sont dans `apps/web/e2e`, trouvent les éléments par leur rôle et leur nom, et échouent à la moindre erreur du navigateur ou si la page dépasse de l'écran. Lance-les quand tu changes un écran : les contrôles de GitHub le font aussi.

## Les règles qui protègent le projet

- L'orange est toujours le travail humain. Le bleu est toujours celui des agents.
- Ne jamais envoyer ni garder le code, les prompts ou les frappes. Le masquage se fait sur le poste, avant l'envoi.
- Une ligne dont l'auteur n'est pas sûr est « inconnue », jamais donnée à l'IA par défaut.
- Une route de l'API change d'abord dans `packages/contract/openapi.yaml`, puis dans le code.
- Chaque texte visible existe en anglais et en français. Écris l'anglais dans `t('…')`, ou `words({…})` pour une constante, puis ajoute le français dans le `french.ts` le plus proche. Un test liste les oublis. Tu ne parles pas français ? Dis-le dans ta pull request : on traduira.
- L'interface est originale. Ne copie pas les écrans, les textes ou le logo d'un autre produit.
- Les auteurs des commits sont des personnes. N'ajoute pas un outil d'IA comme auteur ou coauteur.
- Ne commite jamais un mot de passe, une clé ou un fichier `.env`.

Les règles d'interface sont dans [docs/interface.fr.md](docs/interface.fr.md).

## Travailler sur l'API

L'API Laravel va dans `apps/api`. Le contrat fait foi, et `tools/mock-api.mjs` montre le comportement que le site et l'extension attendent. Les fichiers JSON de la branche `demo` peuvent nourrir ses seeders : voir [docs/donnees-de-base.md](docs/donnees-de-base.md).

L'API doit répondre comme le dit `packages/contract/openapi.yaml`. Démarre ton serveur, puis lance :

```bash
pnpm check:server http://localhost:8000
```

La commande essaie les 46 routes de la v0.1 et liste ce qui passe, ce qui est à corriger et ce qui n'est pas encore écrit : tu peux donc t'en servir dès la première route. Elle vérifie les réponses, les permissions, les doublons, le calcul du temps, et qu'une personne ne voit jamais les données d'une autre. Elle crée deux comptes à elle, n'utilise qu'eux, puis les supprime. Pour un serveur qui n'est ni sur ton ordinateur ni sur ton réseau, ajoute `--remote`.

## Publier une version

Pour les mainteneurs. Le numéro est le même partout : `package.json` de chaque application, `packages/core`, et `apps/jetbrains/gradle.properties`.

1. Dans `CHANGELOG.md`, vérifie que les lignes faites par des contributeurs finissent par `Thanks to @name.` : la page de la version les remercie à partir de là. Puis remplace `## Unreleased` par la version, par exemple `## v0.1.0-preview.2`. Fusionne.
2. Lance `pnpm release` et ouvre le lien affiché. Relis la page, puis clique sur « Publish release ».
3. `release.yml` construit les extensions depuis cette version et les ajoute, avec leurs empreintes SHA-256. Il refuse une version dont les numéros ne correspondent pas.

Le changement suivant ouvre un nouveau `## Unreleased` en haut du changelog.

## Côté légal

- **Tu gardes tes droits d'auteur.** Ta contribution est publiée sous la licence du dossier qu'elle touche : MIT pour `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim`, `packages/core` et `packages/contract`, AGPL-3.0 pour le reste.
- **Tu certifies son origine.** En ouvrant une pull request, tu acceptes le [Developer Certificate of Origin](DCO) : tu as écrit ce travail, ou tu as le droit de le donner sous cette licence. Si ton employeur possède ce que tu écris, demande-lui d'abord son accord.
- **Dis d'où vient le reste.** Cite le code, l'image, la police ou le texte qui n'est pas de toi, avec sa source et sa licence. Rien sans licence claire.
- **Tu réponds de chaque ligne**, quels que soient tes outils. Tu dois pouvoir l'expliquer.
- **Tout reste public.** Ton nom, ton email dans Git et tes messages restent visibles. GitHub peut te donner une [adresse privée](https://docs.github.com/fr/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

## Ce qu'on refuse

On ferme sans long débat, et on peut bloquer et signaler le compte :

- du code qui cache ce qu'il fait, télécharge ou lance quelque chose sans l'expliquer, ou collecte des données ;
- un nouveau paquet, un changement des vérifications, de la construction ou des scripts d'installation sans raison ;
- les pull requests automatiques, en masse ou copiées, que personne ne sait expliquer ;
- la pression pour fusionner vite, ou les demandes d'accès et de clés.

Les mainteneurs lisent le code avant de le lancer et peuvent refuser une contribution. [docs/reviewing.md](docs/reviewing.md) montre ce qu'ils vérifient.

Chaque participant suit le [code de conduite](CODE_OF_CONDUCT.md).
