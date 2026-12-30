# Feuille de route

[English](ROADMAP.md) | Français

Toutes les fonctions prévues, version par version. Mis à jour le 30 décembre 2026.

On passe à la version suivante quand son critère est rempli, pas à une date. Une fonction est livrée quand son « Terminé quand » est vérifié avec le vrai serveur. Le détail est dans le [cahier des charges](docs/specification.fr.md), et l'avancement dans l'[état du projet](docs/status.fr.md).

## Où on en est

**Marche aujourd'hui, avec des données d'exemple ou le serveur de test**

- Le site : tous les écrans prévus jusqu'à la v1.0.
- Les extensions pour VS Code, les IDE JetBrains, Neovim et les navigateurs.
- Relier Claude Code, Codex et Copilot CLI.
- Envoyer depuis les plugins faits pour WakaTime, dans d'autres éditeurs.
- Cette documentation, en anglais et en français.

**En cours**

- L'API Laravel v0.1, par un autre développeur. Son code n'est pas encore dans ce dépôt.

**Ce que tu ne peux pas encore faire**

- Mesurer ton propre temps : rien ne garde de vraies données avant l'API.
- Installer une extension depuis une boutique : tu télécharges son fichier sur la [page des versions](https://github.com/prince0xdev/tickwise/releases).
- Héberger un Tickwise complet.

## Comment lire les statuts

Une fonction qui a besoin de l'API ne compte jamais comme faite avant le vrai serveur, même si son écran est prêt.

| Statut | Sens |
| --- | --- |
| 🟢 Fait | Marche sans l'API |
| 🟡 Construit, attend l'API | Le côté client est construit et tourne avec des données d'exemple ou le serveur de test |
| 🟠 Partiel | Il manque aussi une partie du côté client, précisée à côté |
| ⚪ À faire | Pas commencé |

**Prochaine étape : l'API v0.1, soit 46 routes du [contrat](packages/contract/openapi.yaml).** Elle débloque tout le reste.

## v0.1 : le socle

| Fonction | Terminé quand | Statut |
| --- | --- | --- |
| Compte et clé API | On se connecte par email ou GitHub, puis on crée et révoque une clé | 🟡 |
| Extension VS Code | Le temps remonte après avoir collé la clé, sans autre réglage | 🟡 |
| Réception des heartbeats | L'envoi unitaire ou par lot fonctionne ; un doublon ne compte qu'une fois | 🟡 |
| Mode hors ligne | Une journée sans réseau se synchronise sans perte | 🟡 |
| Tableau de bord | Aujourd'hui, 7 jours, 30 jours ou dates libres ; historique complet | 🟡 |
| Répartitions | Projets, langages, éditeurs, machines, branches, fichiers, catégories | 🟡 |
| Page projet | Temps, branches et fichiers les plus travaillés | 🟡 |
| Confidentialité | Fichiers, dossiers, branches et projets masquables avant l'envoi | 🟡 |
| Auto-hébergement | `docker compose up` donne une instance utilisable | 🟠 Lance le site et le serveur de test, qui ne garde rien |
| Clients WakaTime : envoi | Les clients existants envoient leur temps et lisent le total du jour en changeant l'URL de l'API et la clé | 🟡 Essayé avec wakatime-cli 1.139 |
| Documentation | L'installation, l'hébergement, l'API, la vie privée et l'ajout d'un agent sont expliqués dans les deux langues | 🟢 |
| Français et anglais | Le site et l'extension existent dans les deux langues | 🟢 |

**Pour passer à la suite :** les deux mainteneurs l'utilisent 7 jours sans perte.

## v0.2 : l'IA et les widgets

C'est la version qui distingue Tickwise. Elle passe donc avant les équipes.

| Fonction | Terminé quand | Statut |
| --- | --- | --- |
| Sessions d'agents IA | Une session Claude Code affiche durée, modèle, tokens et projet | 🟡 Essayé avec le vrai Claude Code et un faux modèle |
| Coûts IA estimés | Le coût se lit par modèle, projet et jour, avec le tarif utilisé | 🟡 |
| Code IA ou humain | Les lignes sont attribuées, ou marquées « inconnu » | 🟡 |
| Widgets VS Code | Six widgets se réordonnent et se masquent | 🟡 |
| Objectifs illimités | On vise un temps par projet ou langage, par jour ou semaine | 🟡 |
| Import WakaTime | Un export WakaTime est repris sans doublon | 🟡 |
| Export JSON et CSV | On récupère toutes ses données | 🟡 |
| Clients WakaTime : statistiques | Les clients existants lisent les résumés, les statistiques et les projets | 🟡 |

**Pour passer à la suite :** 10 testeurs externes, et coûts IA vérifiés.

### Agents IA

Claude Code d'abord, puis un adaptateur par outil, selon ce que chacun expose. Les prompts, les réponses et le code ne sont jamais collectés. Ce que chaque agent envoie est décrit dans [docs/agent-exports.md](docs/agent-exports.md).

| Agent | Statut |
| --- | --- |
| Claude Code | 🟡 Se relie depuis VS Code et JetBrains, qui ajoutent le projet |
| Codex | 🟡 Se relie depuis VS Code et JetBrains ; ne donne ni session ni projet |
| Copilot | 🟡 Copilot CLI se démarre et se mesure depuis VS Code et JetBrains ; ne donne pas le projet |
| Cursor | ⚪ Aucun export OpenTelemetry trouvé ; il faut un programme à part |

## v0.3 : partage et intégrations

Tout partage est volontaire, et privé par défaut.

| Fonction | Terminé quand | Statut |
| --- | --- | --- |
| Assistant en langage naturel | Chaque réponse montre les chiffres et la période utilisés | 🟡 |
| Résumé quotidien | Un brouillon de standup sort des projets, branches et commits | 🟡 |
| Clé personnelle ou modèle local | On utilise la clé de son fournisseur, chiffrée, ou un modèle local compatible | 🟡 |
| Serveur MCP | Un agent lit les statistiques avec une clé en lecture seule | 🟡 |
| GitHub et GitLab | Chaque commit et PR affiche son temps de code | 🟡 |
| Rapports par email | On choisit la fréquence, on se désabonne en un clic | 🟡 |
| Profil public, badges, graphiques | Chaque élément public s'active séparément | 🟡 |
| Classements public et privés | La participation est volontaire | 🟡 |
| Règles personnalisées | Un aperçu montre l'effet avant de modifier l'historique | 🟡 |
| Calendrier et durées externes | Les réunions ne gonflent pas le temps de code | 🟡 |

**Pour passer à la suite :** 3 PR externes fusionnées.

## v1.0 : équipes et freelances

Chaque membre voit et accepte ce qu'il partage. Il n'y a aucun score individuel.

| Fonction | Terminé quand | Statut |
| --- | --- | --- |
| Équipes et rôles | Propriétaire, admin, membre et lecteur ont des droits testés | 🟡 |
| Tableaux de bord d'équipe | Chaque membre voit et accepte ce qu'il partage | 🟡 |
| Budget IA d'équipe | Une alerte part à 80 % et à 100 % du budget | 🟡 |
| Factures | Une facture PDF sort d'un projet, d'une période et d'un taux | 🟡 |
| Slack et webhooks | Un événement signé part vers une URL choisie | 🟡 |
| Applications OAuth 2.0 | Une application tierce a un accès limité et révocable | 🟡 |

**Pour passer à la suite :** audit de sécurité, et API stable.

## Après la v1.0

Certaines ont commencé en avance.

| Fonction | Statut |
| --- | --- |
| Extension de navigateur | 🟡 Essayée dans Chromium, pas encore dans Firefox |
| Plugin JetBrains | 🟡 Essayé sous Linux, pas encore sous Windows ni macOS |
| Plugin Neovim (absent du cahier des charges) | 🟡 Essayé sous Linux, pas encore sous Windows ni macOS |
| Application de bureau | ⚪ Le site s'installe déjà comme une application |
| Application mobile | ⚪ Le site s'installe déjà comme une application |
| SSO avec OIDC, et SCIM | ⚪ |

## Pas prévu

Les captures d'écran, l'enregistrement des frappes, et tout score individuel servant à noter un salarié.

## Envie d'aider ?

Commence par [CONTRIBUTING.fr.md](CONTRIBUTING.fr.md) et les [premières issues faciles](https://github.com/prince0xdev/tickwise/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
