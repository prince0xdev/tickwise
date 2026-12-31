# État du projet

[English](status.md) | Français

Mis à jour le 30 décembre 2026.

## Fait

- **`apps/api`** : projet Laravel avec les tables, les modèles et les 174 routes du contrat. Essayé sur SQLite, MySQL 8.4 et PostgreSQL 19. Les 46 routes de la v0.1 sont écrites, et les autres répondent 501. Chaque route vérifie la session ou la permission que demande le contrat. `pnpm check:server` passe ses 48 contrôles sur les trois bases. Les chiffres des agents et les objectifs restent vides jusqu'à la v0.2. `heartbeats` n'est pas encore découpée par mois : à trancher avec le test de charge.
- **`packages/core`** : calcul du temps, masquage, client API, données de démo. Testé.
- **Contrat API** : `openapi.yaml`, 174 routes. Les 46 de la v0.1 sont codées côté serveur.
- **`apps/web`** : tous les écrans de `interface.fr.md`, de la v0.1 à la v1.0, plus la page d'accueil en 3D. Vérifié dans Chromium sur ordinateur, tablette et mobile, en démonstration et contre le serveur de test. `pnpm test:e2e` rejoue la connexion, l'accueil, un projet, les agents, la création d'un objectif et la préparation d'une facture, sur ordinateur et téléphone.
- **Compte simulé** (`packages/core/src/account.ts`) : il répond aux mêmes routes pour la démonstration du site et pour le serveur de test.
- **Documentation** à l'adresse `/docs` : pages Markdown dans `apps/web/content/docs`, une recherche, les routes du contrat (`pnpm docs:api`), et la feuille de route et le journal des changements lus dans leurs propres fichiers. Chaque instance montre celle de sa version.
- **`tools/mock-api.mjs`** : serveur de test qui suit le contrat, avec pannes simulées. `pnpm dev:api` le lance.
- **`pnpm check:server`** (`tools/check-server.mjs`) : 48 contrôles qui disent si un serveur suit le contrat pour la v0.1. Le serveur de test les passe tous sauf un : il n'a qu'un jeu de données pour tout le monde.
- **`apps/vscode`** : extension complète. Collecte, file durable, envoi, masquage, connexion par code ou par clé, barre d'état, six widgets, onglet complet, liaison de Claude Code et de Codex, démarrage de Copilot CLI avec ses mesures.
- **`apps/browser`** : extension de navigateur. Sites choisis un par un, projet GitHub et GitLab, file gardée hors connexion, masquage, connexion par code, fenêtre et réglages en HeroUI. Essayée dans Chromium contre le serveur de test. Pas encore essayée dans Firefox, ni avec la vraie fenêtre d'accord du navigateur.
- **`apps/jetbrains`** : plugin pour les IDE JetBrains (2024.3 et plus). Mêmes règles, même masquage, mêmes widgets et mêmes agents que l'extension VS Code, réécrits en Kotlin. La page des widgets est celle de `apps/vscode`. Essayé dans IntelliJ IDEA 2024.3 sous Linux contre le serveur de test : connexion par clé, démo, frappe, envoi, widgets, vue complète, journal et diagnostic. Pas encore essayé sous Windows ni macOS, ni publié sur le JetBrains Marketplace.
- **`apps/neovim`** : plugin pour Neovim 0.9 et plus, avec Node.js 20 ou plus récent. Activité, lignes, file durable, masquage, connexion par code ou par clé, fenêtre de la journée, journal des envois et temps pour la ligne d'état. Essayé sous Linux avec Neovim 0.9.5 et 0.11.5 contre le serveur de test. Pas encore essayé sous Windows ni macOS. Il ne relie pas les agents et ne mesure pas les compilations.
- **Docker** : `compose.yaml` lance le site, l'API, son worker, son planificateur, Postgres et Redis, et garde les données. `compose.demo.yaml` lance le site et le serveur de test. L'image du site marche aussi seule, avec `TICKWISE_API_URL`. `heroku.yml` lance l'API et son worker sur Heroku : pas encore essayé là-bas. La CI lance les deux, compare l'API au contrat, et la redémarre pour vérifier que rien n'est perdu.
- **Application installable** : manifeste, icônes et page hors ligne (`public/sw.js`), qui ne garde aucune donnée du compte. Rubrique Réglages, Applications. Pas encore essayée sur un vrai téléphone ; hors de `localhost`, il faut https.
- **Anglais et français** : site, extensions, factures, rapports et serveur de test. L'anglais est écrit dans le code, le français en est la traduction. Les outils du terminal et les adresses du site sont en anglais seulement. Le site suit le navigateur, puis le choix de la personne (cookie `tickwise_language` et réglage `locale` du compte). L'extension suit la langue de VS Code.
- **Dépôt open source** : licences AGPL-3.0 et MIT, guides en anglais et en français, modèles d'issue et de PR, vérifications automatiques.
- **Versions** : `pnpm release` ouvre la page GitHub d'une nouvelle version, déjà remplie. Quand une personne la publie, `release.yml` construit les quatre extensions et les ajoute. Ce workflow n'a pas encore tourné sur GitHub.
- **Branche `demo`** : `main` plus le dossier `data/`, des données de base modifiables. Voir `donnees-de-base.md`.
- **Design mobile et extension** : la journée se lit sur une couronne, avec des blocs plus aérés.

L'extension a été installée depuis son paquet dans code-server 4.151 (VS Code 1.151) et testée contre le serveur de test. Elle s'installe dans VS Code de bureau sous Windows, mais ses fonctions n'y ont pas été vérifiées. Elle n'a **pas** été essayée sous macOS. Claude Code 2.1.358 a vraiment été relié et mesuré depuis VS Code et IntelliJ IDEA, avec un faux modèle et sans compte.

## Essayer

```bash
pnpm install
pnpm dev                 # le site avec les données de démonstration
pnpm demo                # le site branché sur le serveur de test
docker compose -f compose.demo.yaml up --build # la même chose dans Docker
docker compose up --build # le site et la vraie API
pnpm load:server         # le test de charge d'un serveur
pnpm demo:vscode         # construit et installe l'extension
pnpm demo:browser        # construit l'extension de navigateur
pnpm demo:jetbrains      # construit le plugin JetBrains (Java 21)
pnpm demo:neovim         # construit le plugin Neovim
pnpm dev:api             # le serveur de test seul, port 8000
pnpm release             # affiche le lien qui publie une nouvelle version
pnpm package:vscode      # crée apps/vscode/dist/tickwise.vsix
```

Pour brancher le site sur le serveur de test : `TICKWISE_API_URL=http://127.0.0.1:8000 pnpm dev`, ou `$env:TICKWISE_API_URL='http://127.0.0.1:8000'; pnpm dev` dans PowerShell. Le compte et la clé s'affichent au lancement de `pnpm dev:api`.

## À faire ensuite, dans l'ordre

Toutes les fonctions, version par version : `ROADMAP.fr.md`. Change son statut quand une fonction avance.

1. Essayer avec le vrai serveur le site, les extensions, wakatime-cli, une app GitHub et de vrais emails.
2. Relier Claude Code avec un vrai compte, et comparer son coût à la facture.
3. Essayer l'extension dans VS Code de bureau et le plugin JetBrains sous Windows et macOS.
4. Brancher les écrans sur de vrais services : emails, GitHub, GitLab, Slack, agendas, modèle de l'assistant et MCP. Ils n'ont été essayés qu'avec le serveur de test.
5. Activer sur GitHub le signalement privé de failles et la protection de `main`.

## Bon à savoir

- Licences : AGPL-3.0 pour le site, l'API et le reste du dépôt ; MIT pour `apps/vscode`, `apps/browser`, `apps/jetbrains`, `apps/neovim` et `packages/*`.
- Le calcul du temps, le masquage et le classement des lignes existent deux fois : en TypeScript (`packages/core`, `apps/vscode`) et en Kotlin (`apps/jetbrains`, dossier `core`). Une règle qui change doit changer des deux côtés, avec son test. Neovim utilise directement les fichiers TypeScript de `apps/vscode/src` : ils ne doivent pas importer `vscode`.
- L'extension attend les réglages de masquage du compte avant tout envoi. Une clé collée doit donc avoir la portée `account:read`.
- Tâches de compilation et de tests (`apps/vscode/src/tasks.ts` et `Tasks.kt`) : 15 minutes au plus, fenêtre au premier plan. La frappe passe avant. VS Code les reconnaît par leur groupe, JetBrains par ses propres annonces.
- Elle n'attribue jamais une ligne à l'IA. Un collage, une réécriture par un agent ou une mise en forme comptent comme « inconnu ».
- Codex : ne relier que `metrics_exporter`. Ses journaux (`exporter`) contiennent les commandes, leur résultat et l'email du compte, même avec `log_user_prompt = false`. Vérifié avec Codex 0.180 et un faux modèle, en ligne de commande et dans le mode que lance son extension VS Code. Pas encore essayé avec un vrai compte.
- Autres agents : `docs/agent-exports.md` dit ce que chacun envoie. Copilot CLI n'a pas de fichier de réglages : l'extension VS Code le démarre dans son propre terminal (`apps/vscode/src/copilot.ts`), avec ses mesures seules. Essayé sous Linux avec la version 1.0.129 et un faux modèle ; pas encore sous Windows ni macOS, ni avec un vrai compte. Le plugin JetBrains fait pareil dans sa fenêtre Run (`Copilot.kt`) : les deux suivent les mêmes règles. Gemini CLI ne doit pas être relié : il met l'email du compte sur chaque mesure.
- Relier un agent écrit la clé Tickwise en clair dans le fichier de réglages de cet agent, avec des droits limités à l'utilisateur. L'extension le dit avant.

## À régler avec le développeur du serveur

- Commence par `pnpm check:server http://localhost:8000` : la commande dit ce qui est fait, ce qui est à corriger et ce qui n'est pas encore écrit. Le temps peut être calculé dans une file d'attente : elle attend jusqu'à 10 secondes.
- Agents : `docs/agent-exports.md` dit ce que chacun envoie et comment le compter, avec de vrais exports dans `packages/core/test/fixtures`. `AiSession` a un nouveau champ, `agent_seconds` : une session peut rester ouverte des heures et travailler quelques minutes.
- Les dates sont en UTC, même pour les points d'une courbe par jour : minuit à Paris s'écrit `23:00:00Z` la veille. Les clients retrouvent le jour avec le fuseau de la personne.
- Outils WakaTime : `readWakatimeHeartbeat` (`packages/core/src/wakatime.ts`) et `tools/mock-wakatime.mjs` montrent l'échange, vérifié avec wakatime-cli 1.139. Trois choses ont changé dans le contrat : il appelle `/statusbar/today` et pas seulement `/status_bar/today` ; `heartbeats.bulk` répond par des paires `[réponse, statut]` ; il refuse toute clé qui n'est pas un UUID, donc `POST /api-keys` accepte `format: wakatime`. Ne garde jamais les `dependencies` qu'il peut envoyer, ni l'adresse complète d'une page.
- Factures en PDF : les noms latins, grecs et cyrilliques doivent s'afficher et se copier. Le site annonce les autres caractères d'après `unprintable` (`packages/core/src/pdf-font.ts`) : garder la même liste. Les polices Arimo (licence OFL) sont dans `packages/core/fonts`.
- Codex : `readCodexUsage` (`packages/core/src/codex.ts`) montre comment lire ses mesures, avec un export réel dans `packages/core/test/fixtures`. Il envoie chaque mesure deux fois (`codex.turn.token_usage` et sa version `v2`) : n'en lire qu'une. Il ne donne ni session ni projet. Le coût reste à calculer avec les tarifs datés.
- Copilot CLI : `readCopilotTotals` et `copilotSince` (`packages/core/src/copilot.ts`) montrent comment lire ses mesures, avec un export réel dans les fixtures. Chaque export répète les totaux du processus (`service.instance.id`) : garder les derniers et ne compter que la différence. Il ne donne ni projet ni coût.
- OpenTelemetry : les agents envoient à `/api/v1/otlp/v1/…`, comme dans le contrat. Sur `/logs`, ne jamais garder de texte de prompt, de commande ou de résultat, même si un client en envoie.
- L'extension de navigateur envoie des heartbeats `type: domain`, sans langage ni branche. Ne pas les montrer comme un langage inconnu. La page d'approbation reçoit `for=browser` ou `for=neovim`.
- Liens envoyés par email : `/password?token=`, `/verify-email?token=` et `/unsubscribe?token=`. L'adresse pour approuver un appareil est `/device`.
- Langue : le site et l'extension envoient `Accept-Language` (`fr` ou `en`). Les messages d'erreur, factures et emails du serveur doivent suivre. Pour un email, c'est le réglage `locale` du compte.
- Les noms masqués (`masqué.ts`, `Projet masqué`) restent en français dans les deux langues : ils partent au serveur et doivent rester identiques.
- Connexion avec GitHub : le site appelle lui-même `/auth/github/redirect` et `/auth/github/callback`, et la seconde répond maintenant avec la session, pas avec une redirection. L'adresse de retour à donner à GitHub est celle du site, `/api/session/github/callback`. `state` sert une fois, pendant 10 minutes. Ne rejoindre un compte existant que si l'adresse email est vérifiée des deux côtés. `github_sign_in` dans `/meta` montre ou cache le bouton. Essayé seulement avec le serveur de test, qui joue le rôle de GitHub.
- Applications OAuth : `/oauth/authorize` redirige vers le site, `/authorize?request={id}`. La personne y répond, avec les deux nouvelles routes `/oauth/requests/{request_id}`. Une application ou une adresse inconnue reçoit un 422, jamais une redirection. Le serveur de test montre l'échange complet, avec PKCE, des codes à usage unique et des jetons de renouvellement. Il ne vérifie pas les permissions : le vrai serveur doit le faire.
- L'assistant et le résumé du jour demandent une session du site : l'extension ouvre donc le site.

## Décisions ouvertes

- Nom définitif, nom de l'éditeur sur le Marketplace, instance publique ou non, hébergement du web (Heroku ou Vercel).
- Heroku est en maintenance, sans nouvelles fonctions, depuis février 2026. Garder des images Docker standard.
- Logo : les fichiers de `docs/brand/*.svg` font foi. Les images de `docs/brand/images` montrent une variante au bloc bleu trop large.
