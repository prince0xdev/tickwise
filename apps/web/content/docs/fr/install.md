# Essayer avec des données d'exemple

Tu peux voir tout Tickwise sur ton ordinateur, avec deux mois d'activité d'exemple. Aucun compte à créer, et rien ne quitte ta machine.

## Avec Node.js

Il te faut [Node.js 22](https://nodejs.org) ou plus récent et [pnpm 10](https://pnpm.io/installation).

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm demo
```

Le terminal affiche l'adresse, le compte et la suite, en anglais. Ouvre `http://localhost:3000/sign-in` et clique sur « Entrer avec le compte de démo ».

La branche `demo` contient un dossier `data/` : de simples fichiers JSON. Change une ligne, relance, et les graphiques suivent.

Sur les branches `main` et `demo`, `pnpm demo` récupère d'abord la dernière version. Il n'écrase jamais tes fichiers : si l'un d'eux gêne, il dit quoi faire. `TICKWISE_NO_UPDATE=1` coupe cette mise à jour.

## Avec Docker

Il n'y a rien d'autre à installer :

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
docker compose -f compose.demo.yaml up --build
```

Ouvre ensuite `http://localhost:3000` et connecte-toi avec le compte affiché.

> Cela démarre un serveur de test qui oublie tout quand il s'arrête. Il sert à essayer Tickwise, jamais à garder de vraies données. Pour garder les tiennes, [héberge-le toi-même](/docs/self-hosting).

## Ajouter une extension

Télécharge le fichier de ton outil sur la [page des versions](https://github.com/prince0xdev/tickwise/releases). Tu n'as rien à construire.

| Outil | Son nom contient | Comment l'installer |
| --- | --- | --- |
| VS Code, Cursor, Windsurf | `vscode` | Panneau Extensions, menu « … », « Installer à partir de VSIX… » |
| IDE JetBrains, 2024.3 ou plus récent | `jetbrains` | Paramètres, Plugins, engrenage, « Install Plugin from Disk… ». Ne le décompresse pas |
| Chrome, Edge, Brave, Opera | `chrome` | Décompresse-le. Dans `chrome://extensions`, active « Mode développeur », puis « Charger l'extension non empaquetée » |
| Neovim 0.9 ou plus récent, avec Node.js 20 | `neovim` | Décompresse-le, puis ajoute le dossier `tickwise.nvim` à ton runtime path |

Garde la démo lancée, puis choisis « Essayer la démo » dans l'extension.

## Construire une extension toi-même

Pour essayer le code le plus récent, ouvre un deuxième terminal dans le même dossier. Chaque commande construit l'extension et te dit quoi faire ensuite.

| Outil | Commande | Il faut aussi |
| --- | --- | --- |
| VS Code | `pnpm demo:vscode` | Rien |
| IDE JetBrains | `pnpm demo:jetbrains` | Java 21 |
| Neovim | `pnpm demo:neovim` | Neovim 0.9 ou plus récent |
| Navigateur | `pnpm demo:browser` | Chrome, Edge, Brave ou Opera |

Pour un autre éditeur basé sur VS Code, ajoute le nom de sa commande : `pnpm demo:vscode cursor`.

## Si ça ne démarre pas

- **Le port est pris.** Arrête l'autre programme qui utilise le port 3000 ou 8000. Ou choisis-en d'autres avec les variables `SITE_PORT` et `API_PORT`.
- **La connexion échoue.** Seul le compte de démo marche ici : `demo@tickwise.test`, avec le mot de passe `tickwise`.
- **Autre chose ?** [Ouvre une issue](https://github.com/prince0xdev/tickwise/issues) avec ce qu'affiche le terminal.
