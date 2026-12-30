<p align="center"><img src="docs/brand/images/05_repository_banner.jpg" alt="Tickwise. Every tick counts." width="760"></p>

<p align="center"><b>Ton temps de code et le travail de tes agents IA, à la même échelle.</b><br>Open source, prévu pour tourner sur ton propre serveur.</p>

<p align="center"><a href="README.md">English</a> | Français</p>

![Le tableau de bord Tickwise : temps de code, temps des agents et coût estimé du jour](apps/web/public/images/apercu.webp)

> [!IMPORTANT]
> Tickwise est en construction. Le site et l'extension VS Code marchent déjà avec des données d'exemple. Le serveur qui garde les vraies données n'est pas encore codé : tu ne peux donc pas encore mesurer ton propre temps.

## Ce que ça fait

- **Deux horloges, jamais mélangées.** Ton temps est en orange. Celui de tes agents est en bleu. Trois agents pendant une heure, c'est 3 h d'agent et 1 h au calendrier.
- **Un coût honnête.** Le coût IA est une estimation, faite avec les tokens et le tarif du jour. L'interface le dit.
- **Un auteur honnête.** Quand Tickwise n'est pas sûr de l'auteur d'une ligne, il répond « inconnu ».
- **Privé dès le départ.** Ton code, tes prompts et tes frappes ne quittent jamais ta machine. Les noms de fichiers, de branches et de projets peuvent être masqués avant l'envoi.
- **Dans ton éditeur.** Le temps du jour est dans la barre d'état de VS Code, avec six widgets aux couleurs de ton thème.

![Tickwise dans VS Code : le panneau et l'onglet complet](apps/web/public/images/vscode.webp)

## Essayer

Il faut [Node.js 22](https://nodejs.org) ou plus et [pnpm 10](https://pnpm.io/fr/installation).

```bash
git clone -b demo https://github.com/prince0xdev/tickwise.git
cd tickwise
pnpm install
pnpm demo
```

Le terminal affiche tout ce qu'il faut : l'adresse, le compte et la suite. Ouvre <http://localhost:3000/sign-in> et clique sur « Entrer avec le compte de démo ». Le compte est `demo@tickwise.test`, mot de passe `tickwise` ; aucun autre ne marche ici.

La branche `demo`, c'est `main` plus un dossier `data/` : deux mois d'activité d'exemple dans de simples fichiers JSON. Change une ligne, relance, et les graphiques suivent. Le format est décrit dans [docs/donnees-de-base.md](docs/donnees-de-base.md).

Sur les branches `main` et `demo`, `pnpm demo` récupère d'abord la dernière version. Il n'écrase jamais tes fichiers : si l'un d'eux gêne, il dit quoi faire. `TICKWISE_NO_UPDATE=1` coupe cette mise à jour.

Pour essayer l'extension VS Code, garde `pnpm demo` lancé et ouvre un deuxième terminal :

```bash
pnpm demo:vscode
```

Cette commande construit l'extension et l'installe. Dans VS Code, fais Ctrl+Maj+P (Cmd+Maj+P sur Mac) et lance « Tickwise : Essayer la démo ». Pour un autre éditeur, ajoute le nom de sa commande, par exemple `pnpm demo:vscode cursor`.

Pour installer une extension sans la construire, télécharge-la sur la [page des versions](https://github.com/prince0xdev/tickwise/releases).

Pour un IDE JetBrains, lance `pnpm demo:jetbrains` (il faut Java 21) et suis les étapes affichées.

Pour Neovim, lance `pnpm demo:neovim`. Voir [son guide](apps/neovim/README.md).

Pour l'extension de navigateur, lance `pnpm demo:browser` et suis les étapes affichées. Elle ne mesure que les sites que tu choisis.

Avec Docker, rien d'autre à installer :

```bash
docker compose -f compose.demo.yaml up --build   # pour essayer : données d'exemple, oubliées à l'arrêt
docker compose up --build                        # pour l'utiliser : ton compte et tes données, gardés dans des volumes Docker
```

Ouvre ensuite <http://localhost:3000>. La seconde a pour l'instant les fonctions de la v0.1 : voir [L'héberger toi-même](apps/web/content/docs/fr/self-hosting.md). Pour lancer le site seul devant ta propre API, crée l'image avec `docker build -t tickwise-web .` et donne `TICKWISE_API_URL`.

Sur téléphone ou ordinateur, Tickwise s'installe aussi comme une application : Réglages, puis Applications.

## Dans le dépôt

| Dossier | Contenu | État |
| --- | --- | --- |
| `apps/web` | Site Next.js et HeroUI | Écrans faits |
| `apps/vscode` | Extension VS Code | Faite, testée contre le serveur de test |
| `apps/browser` | Extension de navigateur, HeroUI | Faite pour Chrome et ses cousins, Firefox pas encore essayé |
| `apps/jetbrains` | Plugin pour IntelliJ IDEA, PhpStorm, WebStorm, PyCharm… | Fait, testé contre le serveur de test |
| `apps/neovim` | Plugin Neovim, Lua et Node.js | Fait, testé avec le serveur de test |
| `apps/api` | API Laravel | v0.1 écrite, la suite à venir |
| `packages/core` | Calcul du temps, masquage, client API | Testé |
| `packages/contract` | Contrat OpenAPI 3.1 | Fait foi pour tout le reste |
| `tools` | Serveur de test qui suit le contrat | Testé |

La suite du travail est dans la [feuille de route](ROADMAP.fr.md). La documentation est sur le site, à l'adresse `/docs` : lance `pnpm dev`, puis ouvre <http://localhost:3000/docs>.

## Contribuer

Les bugs, les idées et les pull requests sont les bienvenus, en français ou en anglais. Pas besoin de serveur ni de compte : `pnpm install`, puis `pnpm dev`.

- **C'est ta première fois ?** Choisis une [bonne première issue](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Chacune dit où regarder et quand c'est fini.
- **Tu veux plus gros ?** Regarde là où [on cherche de l'aide](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- **Tu ne codes pas ?** Certaines issues se font [sans code](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22no+code+needed%22) : essayer, écrire, traduire.

[CONTRIBUTING.fr.md](CONTRIBUTING.fr.md) explique le reste. Merci à [toutes les personnes qui ont contribué](https://github.com/prince0xdev/tickwise/graphs/contributors). Une faille de sécurité se signale [en privé](SECURITY.md).

## Licence

- Le site, l'API et tout ce qui n'est pas cité plus bas : [AGPL-3.0](LICENSE). Si tu héberges une version modifiée, tu dois partager son code.
- `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim`, `packages/core` et `packages/contract` : [MIT](packages/core/LICENSE).
- Les polices de `apps/web/app/fonts` et `packages/core/fonts` : SIL Open Font License 1.1, avec leur texte à côté.

Tickwise est fourni sans aucune garantie, comme le disent ses licences. Elles couvrent le code. Elles ne donnent pas le droit de présenter une version modifiée comme le Tickwise officiel. Le nom est provisoire et peut changer.

WakaTime, VS Code, GitHub, Claude Code, Codex et les autres noms cités appartiennent à leurs propriétaires. Tickwise est indépendant et n'est pas affilié à eux.

Ce que le logiciel collecte, et qui en est responsable : [PRIVACY.md](PRIVACY.md#en-français).
