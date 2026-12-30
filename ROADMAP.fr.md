# Feuille de route

[English](ROADMAP.md) | Français

Ce qui est fait, ce qui vient ensuite et dans quel ordre, pour les personnes et pour les agents de code. Mis à jour le 30 décembre 2026.

On passe à la version suivante quand son critère est rempli, pas à une date. Une fonction est livrée quand son « Terminé quand » est vérifié avec le vrai serveur. Le détail est dans le [cahier des charges](docs/specification.fr.md), et l'avancement dans l'[état du projet](docs/status.fr.md).

## Où on en est

**Marche aujourd'hui, avec des données d'exemple ou le serveur de test**

- Le site : tous les écrans prévus jusqu'à la v1.0.
- Les extensions pour VS Code, les IDE JetBrains, Neovim et les navigateurs.
- Relier Claude Code, Codex et Copilot CLI.
- Envoyer depuis les plugins faits pour WakaTime, dans d'autres éditeurs.
- La documentation, en anglais et en français.

**Prochaine étape : l'API Laravel v0.1**

- Elle compte 46 des 174 routes du [contrat](packages/contract/openapi.yaml). Elles sont écrites dans `apps/api`. Les autres routes sont définies et répondent 501.
- Elle débloque tout le reste. Ses lots sont listés plus bas, dans l'ordre.

**Ce que tu ne peux pas encore faire**

- Mesurer ton propre temps : rien ne garde de vraies données avant l'API.
- Installer une extension depuis une boutique : tu télécharges son fichier sur la [page des versions](https://github.com/prince0xdev/tickwise/releases).
- Héberger un Tickwise complet.

## Commence ici si tu codes

1. Lis [CLAUDE.md](CLAUDE.md) : les règles et les commandes. Elles valent pour tous les outils et toutes les personnes.
2. Choisis une seule ligne de cette page. Chacune a un code fixe, comme `API-5` ou `A2` : reprends-le dans l'issue et dans la PR.
3. Vérifie que les lots dont elle dépend sont finis, et qu'aucune issue ou PR ouverte ne la couvre déjà.
4. Lis le « Terminé quand » de la ligne, puis ses routes dans le contrat. Cherche dans ce fichier, ne le lis pas en entier.
5. Écris le test d'abord, puis le code. Reste dans la ligne choisie.
6. Une fois fini, change son statut ici et dans la version anglaise, mets à jour l'état du projet, et ajoute une ligne au CHANGELOG.

Quand deux sources se contredisent, la première de cette liste l'emporte :

1. Le [contrat](packages/contract/openapi.yaml), pour les routes, les champs et les erreurs.
2. [CLAUDE.md](CLAUDE.md), pour les règles du projet.
3. Cette page, pour l'ordre du travail.
4. Le [cahier des charges](docs/specification.fr.md), pour l'intention. Son plan des dossiers est plus ancien que le code : ne crée pas `packages/ui`, `packages/api-client`, `packages/config` ni `infra` à cause de lui.

### Où se trouve quoi

| Partie | Dossier | À savoir |
| --- | --- | --- |
| Contrat | `packages/contract` | Une route se change ici d'abord, puis on lance `pnpm docs:api` |
| Règles communes | `packages/core` | Temps, masquage, formats, client API, lecture des données de chaque agent |
| API | `apps/api` | Laravel. Porte les règles métier et l'authentification |
| Site | `apps/web` | Next.js. Ne joint l'API que par `/api/proxy` |
| VS Code | `apps/vscode` | Sa page de widgets et ses règles servent aux autres extensions |
| JetBrains | `apps/jetbrains` | Copie en Kotlin des règles communes : change les deux ensemble |
| Neovim | `apps/neovim` | Lua, avec les règles TypeScript de VS Code |
| Navigateurs | `apps/browser` | Les sites sont autorisés un par un |
| Serveur de test | `tools/mock-api.mjs` | Montre le comportement attendu de chaque route |
| Contrôle du serveur | `tools/check-server.mjs` | Dit ce qui manque encore à un vrai serveur pour la v0.1 |

## Comment lire les statuts

Une fonction qui a besoin de l'API ne compte jamais comme faite avant le vrai serveur, même si son écran est prêt.

| Statut | Sens |
| --- | --- |
| 🟢 Fait | Marche sans l'API |
| 🟡 Construit, attend l'API | Le côté client est construit et tourne avec des données d'exemple ou le serveur de test |
| 🟠 Partiel | Il manque aussi une partie du côté client, précisée à côté |
| ⚪ À faire | Pas commencé |

Pour une ligne 🟡, le travail restant est côté serveur : ne refais pas l'écran.

## La prochaine étape : l'API v0.1, lot par lot

Un lot, c'est une PR, ou quelques petites. Prends-les dans l'ordre, sauf si la colonne « Dépend de » permet autre chose. Les tables, les modèles et les routes de toutes les versions existent déjà dans `apps/api`. Un lot remplace les réponses 501 de ses routes. **`API-1` à `API-9` sont écrits ; il reste `API-10`.**

| Lot | Contenu | Routes | Dépend de |
| --- | --- | --- | --- |
| `API-1` Base | Postgres, file d'attente Redis, erreurs au format du contrat, contrôles automatiques, `/health`, `/meta`, `/languages` | 3 | Rien |
| `API-2` Comptes | Inscription, connexion, déconnexion, mot de passe oublié, vérification de l'email | 6 | `API-1` |
| `API-3` Réglages | Profil, fuseau horaire, délai d'inactivité, choix de masquage, suppression du compte | 7 | `API-2` |
| `API-4` Clés | Clés API hachées, permissions, révocation | 3 | `API-2` |
| `API-5` Heartbeats | Un seul ou un lot, doublons, lecture et suppression d'une période | 4 | `API-3`, `API-4` |
| `API-6` Temps | Calcul en file d'attente, aujourd'hui, résumé, évolution, répartition, durées | 5 | `API-5` |
| `API-7` Projets et machines | Projets, branches, fichiers, fusion, machines | 9 | `API-6` |
| `API-8` Connexion depuis ailleurs | Approbation d'un éditeur par code, connexion avec GitHub | 5 | `API-4` |
| `API-9` Clients WakaTime | Envoi, et total du jour aux deux adresses | 4 | `API-6` |
| `API-10` Hébergement | L'image de l'API dans `compose.yaml` avec Postgres et Redis, test de charge | 0 | Tous les autres |

### Comment vérifier un lot

Démarre l'API, puis lance cette commande depuis la racine. Elle dit, route par route, ce qui suit le contrat, ce qui est à corriger et ce qui n'est pas encore écrit.

```bash
pnpm check:server http://localhost:8000
```

Quelques contrôles appellent aussi une route d'un lot suivant. Ils restent « pas encore écrits » jusque-là : c'est normal, mais rien ne doit être « à corriger ».

| Lot | Groupes du contrôle à regarder |
| --- | --- |
| `API-1` | The server |
| `API-2` | Accounts, sauf GitHub |
| `API-3` | Settings, et la fin de Leaving |
| `API-4` | Keys and devices, sauf le code de l'éditeur |
| `API-5` | Receiving time, et le début de Leaving |
| `API-6` | Counting time |
| `API-7` | Projects and machines, Everyone at home |
| `API-8` | Le reste de Accounts, et de Keys and devices |
| `API-9` | Tools made for WakaTime |
| `API-10` | Tous, sur l'instance lancée par Docker |

Chaque lot a aussi ses propres tests Pest dans `apps/api/tests`.

### Les pièges à éviter

- **Temps** : un écart égal au délai d'inactivité compte, un écart plus long ouvre une nouvelle durée. Avec 2 minutes de code, 13 de pause et 1 de code, un délai de 15 donne 16 minutes et un délai de 10 en donne 3. Suis `packages/core/src/duration.ts`.
- **Jours** : les dates circulent en UTC, mais un jour commence à minuit dans le fuseau de la personne.
- **Doublons** : un heartbeat porte un UUID créé par le client. Envoyé deux fois, il compte une fois.
- **Recalcul** : le heartbeat est la donnée brute. Changer le délai d'inactivité change les totaux passés.
- **Vie privée** : refuse tout champ qui pourrait contenir du code, un prompt ou une réponse.
- **Isolation** : le projet de quelqu'un d'autre répond 404, comme s'il n'existait pas.
- **Base de données** : Postgres standard uniquement. L'authentification reste dans Laravel, et l'API de données automatique de Supabase reste désactivée.
- **WakaTime** : suis `packages/core/src/wakatime.ts` et `tools/mock-wakatime.mjs`, vérifiés avec le vrai client.

Les questions déjà tranchées pour le serveur sont dans [docs/status.fr.md](docs/status.fr.md), dans la partie destinée au développeur du serveur.

## v0.1 : le socle

| Fonction | Terminé quand | Côté serveur | Statut |
| --- | --- | --- | --- |
| `F1` Compte et clé API | On se connecte par email ou GitHub, puis on crée et révoque une clé | `API-2`, `API-4`, `API-8` | 🟡 Serveur écrit, à essayer avec une vraie app GitHub et de vrais emails |
| `F2` Extension VS Code | Le temps remonte après avoir collé la clé, sans autre réglage | `API-3` à `API-6` | 🟡 Serveur écrit, à essayer avec l'extension |
| `F3` Réception des heartbeats | L'envoi unitaire ou par lot fonctionne ; un doublon ne compte qu'une fois | `API-5` | 🟢 |
| `F4` Mode hors ligne | Une journée sans réseau se synchronise sans perte | `API-5` | 🟡 Serveur écrit, à essayer avec l'extension |
| `F5` Tableau de bord | Aujourd'hui, 7 jours, 30 jours ou dates libres ; historique complet | `API-6` | 🟡 Serveur écrit, à essayer avec tous les écrans |
| `F6` Répartitions | Projets, langages, éditeurs, machines, branches, fichiers, catégories | `API-6` | 🟡 Serveur écrit, à essayer avec tous les écrans |
| `F7` Page projet | Temps, branches et fichiers les plus travaillés | `API-7` | 🟡 Serveur écrit, à essayer avec tous les écrans |
| `F8` Confidentialité | Fichiers, dossiers, branches et projets masquables avant l'envoi | `API-3` | 🟡 Serveur écrit, à essayer avec l'extension |
| `F9` Auto-hébergement | `docker compose up` donne une instance utilisable | `API-10` | 🟠 Lance le site et le serveur de test, qui ne garde rien |
| `F10` Clients WakaTime : envoi | Les clients existants envoient leur temps et lisent le total du jour en changeant l'URL de l'API et la clé | `API-9` | 🟡 Essayé avec wakatime-cli 1.139 sur le serveur de test. Vrai serveur écrit, à essayer avec lui |
| `F11` Documentation | L'installation, l'hébergement, l'API, la vie privée et l'ajout d'un agent sont expliqués dans les deux langues | Rien | 🟢 |
| `F12` Français et anglais | Le site et l'extension existent dans les deux langues | Rien | 🟢 |

**Pour passer à la suite :** les deux mainteneurs l'utilisent 7 jours sans perte.

## v0.2 : l'IA et les widgets

C'est la version qui distingue Tickwise. Elle passe donc avant les équipes. Côté serveur : 26 routes, après la v0.1.

| Fonction | Terminé quand | Tag dans le contrat | Statut |
| --- | --- | --- | --- |
| `A1` Sessions d'agents IA | Une session Claude Code affiche durée, modèle, tokens et projet | AI | 🟡 Essayé avec le vrai Claude Code et un faux modèle |
| `A2` Coûts IA estimés | Le coût se lit par modèle, projet et jour, avec le tarif utilisé | AI | 🟡 |
| `A3` Code IA ou humain | Les lignes sont attribuées, ou marquées « inconnu » | AI | 🟡 |
| `A4` Widgets VS Code | Six widgets se réordonnent et se masquent | Statistics, AI, Goals | 🟡 |
| `A5` Objectifs illimités | On vise un temps par projet ou langage, par jour ou semaine | Goals | 🟡 |
| `A6` Import WakaTime | Un export WakaTime est repris sans doublon | Imports and exports | 🟡 |
| `A7` Export JSON et CSV | On récupère toutes ses données | Imports and exports | 🟡 |
| `A8` Clients WakaTime : statistiques | Les clients existants lisent les résumés, les statistiques et les projets | WakaTime compatibility | 🟡 |

**Pour passer à la suite :** 10 testeurs externes, et coûts IA vérifiés.

### Les pièges à éviter avec l'IA

- **Deux temps, jamais additionnés** : trois agents pendant une heure font trois heures d'agent, mais une heure au calendrier.
- **Tarifs datés** : un prix qui change ne modifie jamais un coût passé. Un coût est toujours présenté comme une estimation.
- **Le doute reste un doute** : une ligne dont l'auteur n'est pas certain est « inconnu ».
- **Jamais collectés** : les prompts, les réponses et le code, même si un agent les envoie.

### Agents IA

Claude Code d'abord, puis un adaptateur par outil, selon ce que chacun expose. Ce que chaque agent envoie est décrit dans [docs/agent-exports.md](docs/agent-exports.md), avec de vrais exports dans `packages/core/test/fixtures`.

| Agent | Statut |
| --- | --- |
| Claude Code | 🟡 Se relie depuis VS Code et JetBrains, qui ajoutent le projet |
| Codex | 🟡 Se relie depuis VS Code et JetBrains ; ne donne ni session ni projet |
| Copilot | 🟡 Copilot CLI se démarre et se mesure depuis VS Code et JetBrains ; ne donne pas le projet |
| Cursor | ⚪ Aucun export OpenTelemetry trouvé ; il faut un programme à part |

## v0.3 : partage et intégrations

Tout partage est volontaire, et privé par défaut. Côté serveur : 52 routes, une fois le critère de la v0.2 rempli.

| Fonction | Terminé quand | Tag dans le contrat | Statut |
| --- | --- | --- | --- |
| `S1` Assistant en langage naturel | Chaque réponse montre les chiffres et la période utilisés | Assistant | 🟡 |
| `S2` Résumé quotidien | Un brouillon de standup sort des projets, branches et commits | Assistant | 🟡 |
| `S3` Clé personnelle ou modèle local | On utilise la clé de son fournisseur, chiffrée, ou un modèle local compatible | Assistant | 🟡 |
| `S4` Serveur MCP | Un agent lit les statistiques avec une clé en lecture seule | MCP | 🟡 |
| `S5` GitHub et GitLab | Chaque commit et PR affiche son temps de code | Integrations | 🟡 |
| `S6` Rapports par email | On choisit la fréquence, on se désabonne en un clic | Reports | 🟡 |
| `S7` Profil public, badges, graphiques | Chaque élément public s'active séparément | Public sharing | 🟡 |
| `S8` Classements public et privés | La participation est volontaire | Leaderboards | 🟡 |
| `S9` Règles personnalisées | Un aperçu montre l'effet avant de modifier l'historique | Rules and external durations | 🟡 |
| `S10` Calendrier et durées externes | Les réunions ne gonflent pas le temps de code | Integrations, Rules and external durations | 🟡 |

L'assistant appelle des fonctions prédéfinies et n'écrit jamais de SQL. Le serveur MCP propose `get_today`, `get_summary`, `list_projects`, `get_ai_costs` et `get_goals`, tous en lecture seule. Tickwise reste entièrement utilisable sans clé de modèle.

**Pour passer à la suite :** 3 PR externes fusionnées.

## v1.0 : équipes et freelances

Chaque membre voit et accepte ce qu'il partage. Il n'y a aucun score individuel. Côté serveur : 50 routes, une fois le critère de la v0.3 rempli.

| Fonction | Terminé quand | Tag dans le contrat | Statut |
| --- | --- | --- | --- |
| `T1` Équipes et rôles | Propriétaire, admin, membre et lecteur ont des droits testés | Teams | 🟡 |
| `T2` Tableaux de bord d'équipe | Chaque membre voit et accepte ce qu'il partage | Teams | 🟡 |
| `T3` Budget IA d'équipe | Une alerte part à 80 % et à 100 % du budget | Teams | 🟡 |
| `T4` Factures | Une facture PDF sort d'un projet, d'une période et d'un taux | Invoices | 🟡 |
| `T5` Slack et webhooks | Un événement signé part vers une URL choisie | Integrations, Webhooks | 🟡 |
| `T6` Applications OAuth 2.0 | Une application tierce a un accès limité et révocable | OAuth 2.0 | 🟡 |

**Pour passer à la suite :** audit de sécurité, et API stable.

## Après la v1.0

Certaines ont commencé en avance.

| Fonction | Statut |
| --- | --- |
| `L1` Extension de navigateur | 🟡 Essayée dans Chromium, pas encore dans Firefox |
| `L2` Plugin JetBrains | 🟡 Essayé sous Linux, pas encore sous Windows ni macOS |
| `L3` Plugin Neovim (absent du cahier des charges) | 🟡 Essayé sous Linux, pas encore sous Windows ni macOS |
| `L4` Application de bureau | ⚪ Le site s'installe déjà comme une application |
| `L5` Application mobile | ⚪ Le site s'installe déjà comme une application |
| `L6` SSO avec OIDC, et SCIM | ⚪ |

## Le travail qui n'attend pas l'API

- Essayer l'extension VS Code sous macOS, et toutes ses fonctions dans VS Code de bureau sous Windows.
- Essayer les plugins JetBrains et Neovim sous Windows et macOS, et l'extension de navigateur dans Firefox.
- Publier l'extension VS Code sur le Marketplace et sur Open VSX. Il faut d'abord choisir le nom de l'éditeur.
- Relier Claude Code avec un vrai compte, et comparer le coût estimé avec la facture.

## Cibles de qualité

Ce sont des hypothèses de départ, à confirmer par le test de charge du lot `API-10`.

| Sujet | Cible |
| --- | --- |
| Réception d'un lot de 25 heartbeats | 95 % des réponses sous 200 ms |
| Tableau de bord sur 30 jours | 95 % des réponses sous 500 ms, côté API |
| Fraîcheur des widgets | Moins de 60 secondes |
| Démarrage de l'extension VS Code | Moins de 100 ms |
| Calcul du temps et des coûts | 95 % couverts par des tests |
| Inscription, clé, premier temps affiché | Tests de bout en bout |
| Site | WCAG 2.1 AA, clavier, lisible à 360 px de large |
| Compte supprimé | Effacé tout de suite, et des sauvegardes sous 30 jours |

## Encore à décider

Seuls les mainteneurs tranchent. Un agent pose la question, il ne choisit pas à leur place.

- Le nom définitif : une application iPhone de suivi du temps s'appelle déjà Tickwise.
- Le nom de l'éditeur sur les boutiques d'extensions.
- Une instance publique, ou seulement l'auto-hébergement.
- L'hébergement du site : Heroku ou Vercel. Tout doit continuer à tourner dans des images Docker standard.

## Pas prévu

Les captures d'écran, l'enregistrement des frappes, et tout score individuel servant à noter un salarié.

## Envie d'aider ?

Commence par [CONTRIBUTING.fr.md](CONTRIBUTING.fr.md) et les [premières issues faciles](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
