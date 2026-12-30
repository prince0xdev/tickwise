# Participer

Tickwise se construit au grand jour. Tu peux aider avec du code, des tests, des traductions ou un bon rapport de bug, en anglais ou en français.

## Choisis quelque chose

- [Les premières issues faciles](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) disent où regarder et quand c'est fini.
- [Sans code](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22), c'est pour tester, écrire et traduire.
- [La feuille de route](/docs/roadmap) montre ce qui manque.

Laisse un commentaire sur l'issue que tu veux, pour que deux personnes ne fassent pas le même travail.

## Lancer le projet

```bash
git clone https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm dev
```

Cela démarre le site avec des données d'exemple, sans aucun serveur.

## Le code

| Dossier | Ce qu'il contient |
| --- | --- |
| `apps/web` | Le site et cette documentation |
| `apps/vscode`, `apps/jetbrains`, `apps/neovim`, `apps/browser` | Les extensions |
| `packages/core` | Les règles communes : temps, masquage, client de l'API |
| `packages/contract` | Le contrat de l'API, que tout le reste suit |
| `tools` | Le serveur de test et les outils de construction |

## Vérifier un serveur

Tu travailles sur l'API ? Cette commande essaie un serveur et liste ce qui suit le contrat, ce qui est à corriger et ce qui n'est pas encore écrit :

```bash
pnpm check:server http://localhost:8000
```

Elle crée deux comptes à elle, n'utilise qu'eux, puis les supprime.

## Avant d'envoyer

```bash
pnpm typecheck
pnpm test
pnpm build
```

Un changement de comportement vient avec son test, une ligne dans `CHANGELOG.md` et, si une fonction avance, son nouveau statut dans `ROADMAP.md` et `ROADMAP.fr.md`. C'est comme ça que tout le monde voit le même avancement [ici](/docs/whats-new).

## Améliorer cette documentation

Chaque page est un fichier Markdown dans `apps/web/content/docs/en`, avec sa traduction dans `fr`. Un lien en bas de chaque page l'ouvre sur GitHub. Si tu ne parles pas français, dis-le dans ta pull request, et on traduira.

[CONTRIBUTING.fr.md](https://github.com/prince0xdev/tickwise/blob/main/CONTRIBUTING.fr.md) donne toutes les règles, et à qui appartient ce que tu écris.
