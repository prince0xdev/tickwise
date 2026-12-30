# Cahier des charges : alternative open source à WakaTime

[English](specification.md) | Français

29 déc. 2026

## Vision et périmètre

Nous construisons un tracker de code open source et auto-hébergeable, qui mesure le travail humain et celui des agents IA. Les fonctions que WakaTime réserve à ses offres payantes y sont incluses. L’interface, le nom et la marque sont originaux.

**Pour qui**

- **Développeur solo** : voir son temps, ses projets et ses coûts IA sans rien saisir.
- **Freelance** : transformer ce temps en facture.
- **Équipe** : suivre l’activité et le budget IA sur son propre serveur.
- **Contributeur open source** : lancer le projet en local et livrer une première PR facilement.

**Ce qui doit nous différencier**

1. L’IA est au centre : sessions d’agents, tokens, coûts, assistant en langage naturel et serveur MCP.
2. Les widgets vivent dans VS Code, pas seulement sur le web.
3. L’historique est complet et l’export est libre, sans palier payant.
4. Les clients WakaTime existants fonctionnent en changeant l’URL de l’API.

**Hors périmètre de la v1** : application mobile, plugins pour tous les éditeurs, captures d’écran, enregistrement des frappes, et tout score individuel servant à noter un salarié.

## Nom et identité

Le nom de travail est **Tickwise**. Il n’est pas définitif : une [application iPhone de suivi du temps](https://apps.apple.com/bs/app/tickwise/id6593669434) le porte déjà.

| Élément | Choix |
| --- | --- |
| Idée | « Every tick counts. » Une graduation par moment de travail |
| Symbole | Cinq graduations sur une ligne de base ; la dernière est un curseur bleu |
| Couleur humaine | Orange `#FF5A1F` |
| Couleur IA | Glacier `#8FE3FF`, dans le logo comme dans les graphiques |
| Fonds et textes | Encre `#0E0F0C`, os `#F4F1E8`, gris `#8B8D83` |
| Typographies | Schibsted Grotesk pour les titres, Commit Mono pour les chiffres |
| Ambiance | Instrument de mesure industriel, grille suisse, photo au flash |
| À éviter | Dégradé violet, néon, robot, cerveau, cadran d’horloge, coche de validation |

## Ce que fait WakaTime, gratuit et payant

Le gratuit s’arrête à une semaine d’historique. L’IA, l’export depuis le tableau de bord, les factures et les statistiques de commits avancées commencent à 14 $ par mois ([tarifs](https://wakatime.com/pricing)).

| Domaine | Gratuit | Payant | Offre minimale |
| --- | --- | --- | --- |
| Historique | 1 semaine | 2 semaines, puis complet | Basic 9 $, Premium 14 $ |
| Rapports | Hebdomadaires | Quotidiens et hebdomadaires | Basic |
| Objectifs | 1 | 3, puis illimités | Basic, Premium |
| Classements | Public | Privés : 5, 50, 100 ou 1 000 développeurs | Basic à Business |
| IA | Aucune mention | Adoption, modèles, dépenses, code IA ou humain | Premium |
| Commits et PR | Aucune mention | Statistiques avancées | Premium |
| Facturation | Aucune mention | Factures créées depuis le temps de code | Premium |
| Équipe | Aucune mention | Tableaux de bord, rapports, droits d’accès | Team 21 $ par développeur |
| Entreprise | Aucune mention | SSO, OIDC, SCIM, accompagnement | Business 24 $ par développeur |

Le reste du produit, à couvrir aussi :

- **Collecte** : [plus de 100 éditeurs, IDE et terminaux](https://wakatime.com/), une application de bureau, une extension navigateur et 15 assistants IA.
- **Équipe et IA** : dépense par développeur et taux de réécriture humaine du code généré ([page équipes](https://wakatime.com/teams)).
- **Intégrations** : GitHub, GitLab, Bitbucket, Slack, Office 365, Google et Microsoft Calendar, Zoom, Paymo, Zube ([liste](https://wakatime.com/integrations)).
- **Données** : règles personnalisées, durées externes, exports, insights et OAuth 2.0 ([API](https://wakatime.com/developers)).
- **Confidentialité** : masquage des fichiers, dossiers, branches et projets ; mode hors ligne ([FAQ](https://wakatime.com/faq)).

## Alternatives open source existantes

Le suivi de base existe déjà en open source. Parmi les trois projets étudiés, aucun ne met en avant un suivi détaillé des tokens et des coûts IA : c’est notre ouverture.

| Projet | Points forts | Ce qui manque |
| --- | --- | --- |
| [Wakapi](https://github.com/muety/wakapi) | Licence MIT, Go, environ 4 500 étoiles, compatible avec les clients WakaTime, import | Objectifs, équipes, API riche ; aucune fonction IA décrite ; PR externes suspendues |
| [Hackatime](https://hackatime.hackclub.com/wakatime-alternative) | Gratuit, historique illimité, plus de 70 éditeurs, temps IA et humain | Équipes et tokens, sans projet de les ajouter |
| [Ziit](https://github.com/0pandadev/ziit) | Extension VS Code, import WakaTime et Wakapi, badges, classement | Aucune fonction IA mentionnée |

## Fonctionnalités à coder

Le MVP (v0.1) tient en neuf fonctions. L’IA arrive dès la v0.2, avant les équipes, car c’est elle qui nous distingue.

### v0.1 : le socle

| Fonction | Terminé quand |
| --- | --- |
| Compte et clé API | On se connecte par email ou GitHub, puis on crée et révoque une clé |
| Extension VS Code | Le temps remonte après avoir collé la clé, sans autre réglage |
| Réception des heartbeats | L’envoi unitaire ou par lot fonctionne ; un doublon ne compte qu’une fois |
| Mode hors ligne | Une journée sans réseau se synchronise sans perte |
| Tableau de bord | Aujourd’hui, 7 jours, 30 jours ou dates libres ; historique complet |
| Répartitions | Projets, langages, éditeurs, machines, branches, fichiers, catégories |
| Page projet | Temps, branches et fichiers les plus travaillés |
| Confidentialité | Noms de fichiers, dossiers, branches et projets masquables avant l’envoi |
| Auto-hébergement | `docker compose up` donne une instance utilisable |

### v0.2 : l’IA et les widgets

| Fonction | Payant chez WakaTime | Terminé quand |
| --- | --- | --- |
| Sessions d’agents IA | Oui | Une session Claude Code affiche durée, modèle, tokens et projet |
| Coûts IA estimés | Oui | Le coût se lit par modèle, projet et jour, avec le tarif utilisé |
| Code IA ou humain | Oui | Les lignes sont attribuées, ou marquées « inconnu » |
| Widgets VS Code | Non recensé | Six widgets se réordonnent et se masquent |
| Objectifs illimités | Oui | On vise un temps par projet ou langage, par jour ou semaine |
| Import WakaTime | Sans objet | Un export WakaTime est repris sans doublon |
| Export JSON et CSV | Oui, depuis le tableau de bord | L’utilisateur récupère toutes ses données |

### v0.3 : partage et intégrations

| Fonction | Payant chez WakaTime | Terminé quand |
| --- | --- | --- |
| Assistant en langage naturel | Non recensé | Chaque réponse montre les chiffres et la période utilisés |
| Serveur MCP | Non recensé | Un agent lit les statistiques avec une clé en lecture seule |
| GitHub et GitLab | Oui, avancé | Chaque commit et PR affiche son temps de code |
| Rapports par email | Quotidiens : oui | On choisit la fréquence et on se désabonne en un clic |
| Profil public, badges, graphiques intégrables | Non | Tout est privé par défaut, chaque élément s’active séparément |
| Classements public et privés | Privés : oui | La participation est volontaire |
| Règles personnalisées | Non recensé | Un aperçu montre l’effet avant de modifier l’historique |
| Durées externes et calendrier | Non recensé | Les réunions apparaissent sans gonfler le temps de code |

### v1.0 : équipes et freelances

| Fonction | Payant chez WakaTime | Terminé quand |
| --- | --- | --- |
| Équipes et rôles | Oui | Propriétaire, admin, membre et lecteur ont des droits testés |
| Tableaux de bord d’équipe | Oui | Chaque membre voit et accepte ce qu’il partage |
| Budget IA d’équipe | Oui | Une alerte part à 80 % et 100 % du budget |
| Factures | Oui | Une facture PDF sort d’un projet, d’une période et d’un taux |
| Slack et webhooks | Oui | Un événement signé part vers une URL choisie |
| Applications OAuth 2.0 | Non recensé | Une application tierce obtient un accès limité et révocable |

### Après la v1.0

SSO OIDC et SCIM, extension navigateur, application de bureau, plugin JetBrains natif, application mobile.

## Couche IA

L’IA joue deux rôles : elle est mesurée comme une activité, et elle aide à lire les données. Le produit reste entièrement utilisable sans clé de modèle.

### Mesurer le travail des agents

- **Claude Code en premier.** Il exporte déjà sessions, tokens et coûts [par OpenTelemetry](https://code.claude.com/docs/en/monitoring-usage). Notre API recevra ce format, sans analyser les conversations.
- **Codex, Cursor et Copilot ensuite**, un adaptateur chacun, selon les données que l’outil expose réellement.
- **Deux temps séparés.** Trois agents lancés en parallèle pendant une heure font trois heures d’agent, mais une heure au calendrier. Le temps humain reste à part.
- **Coût estimé.** Les tarifs des modèles sont datés en base, pour que l’historique ne change pas quand un prix évolue. L’interface précise que ce n’est pas une facture.
- **Jamais collectés** : texte des prompts, réponses et contenu du code.

### Interroger ses données

- **Assistant** : « Sur quoi ai-je passé ma semaine ? », « Quel projet coûte le plus en IA ? ». Le modèle appelle des fonctions prédéfinies ; il n’écrit jamais de SQL.
- **Résumé quotidien** : un brouillon de standup à partir des projets, branches et commits.
- **Clé personnelle** : l’utilisateur fournit la clé de son fournisseur, chiffrée en base, ou branche un modèle local compatible.
- **Serveur MCP** : `get_today`, `get_summary`, `list_projects`, `get_ai_costs` et `get_goals`, tous en lecture seule.

## Extension VS Code

L’extension doit suffire au quotidien : on n’ouvre le site que pour analyser une longue période. Elle est écrite en TypeScript, avec son propre collecteur.

| Emplacement | Contenu |
| --- | --- |
| Barre d’état | Temps du jour ; détail par projet et coût IA au survol |
| Panneau latéral | Widgets à réordonner, masquer ou réduire |
| Onglet complet | 7 et 30 jours, filtres, lien vers le web |
| Palette de commandes | Connexion, pause, objectif, assistant, diagnostic |

**Les six widgets de la v0.2**

1. **Aujourd’hui** : temps total et comparaison avec la moyenne des 7 derniers jours.
2. **Projet en cours** : temps du jour, de la semaine et par branche.
3. **Agents IA** : sessions actives, tokens et coût du jour.
4. **Objectifs** : progression et temps restant.
5. **Rythme** : activité par heure, humain et IA distingués.
6. **Langages et fichiers** : répartition du jour.

**Règles d’expérience**

- La connexion se fait par le navigateur ; coller une clé reste possible.
- Les couleurs viennent du thème VS Code actif, clair, sombre ou contraste élevé.
- Aucune notification par défaut. La pause se fait en un clic.
- Un indicateur montre l’état : à jour, hors ligne ou erreur, avec l’action à faire.
- L’activation prend moins de 100 ms et la saisie n’est jamais bloquée.
- L’extension est publiée sur le Marketplace et sur Open VSX, pour les éditeurs dérivés de VS Code.

## Interface web et UX

Chaque écran répond d’abord à une question par un chiffre ou une phrase, puis montre le détail. L’identité visuelle est la nôtre et ne reprend aucun écran de WakaTime.

| Écran | Question à laquelle il répond |
| --- | --- |
| Accueil | Qu’est-ce que j’ai fait aujourd’hui et cette semaine ? |
| Projets | Où est passé mon temps ? |
| IA | Que font mes agents, et combien coûtent-ils ? |
| Objectifs | Suis-je dans les temps ? |
| Assistant | Comment expliquer ce chiffre ? |
| Équipe | Où en sont nos projets et notre budget IA ? |
| Réglages | Qu’est-ce qui est collecté, et qui le voit ? |

- **Filtres dans l’URL** : une vue se partage ou se retrouve par son lien.
- **Palette de commandes** : `Ctrl+K` ou `Cmd+K` mène à tout écran ou projet.
- **Composants communs** : le web et l’extension partagent couleurs, graphiques et formats de durée.
- **États vides utiles** : un nouveau compte voit l’étape suivante, jamais un graphique à zéro.
- **Français et anglais** dès la v0.1.
- **Accessibilité** : WCAG 2.1 AA, navigation au clavier, valeurs des graphiques lisibles en texte.
- **Mobile** : toutes les pages de consultation fonctionnent à 360 px de large.

## Architecture technique

Laravel porte toutes les règles métier. Next.js et l’extension ne parlent jamais directement à la base.

*Diagram: Tout passe par une seule API Laravel (Architecture : clients, application, données)*

Heroku ou Docker\
Supabase\
Extension VS Code · Collecte, widgets, hors ligne\
Clients WakaTime · Autres éditeurs, URL modifiée\
Agents IA · Envoi : OpenTelemetry · Lecture : MCP\
Web Next.js · Tableaux de bord · Profils et assistant\
API Laravel · Comptes, clés et droits · Réception et statistiques · Serveur MCP\
Workers Laravel · File d’attente Redis · Durées, coûts, rapports · Imports et exports\
Modèle IA, optionnel · Clé perso ou modèle local\
Postgres · Toutes les données\
Storage · Exports et factures

- **Laravel** : l’API répond vite et met les calculs en file. Les workers font les agrégats, les emails et les imports.
- **Next.js** : rendu serveur pour l’accueil et les profils publics, interface interactive pour les tableaux de bord.
- **Supabase** : Postgres et stockage de fichiers. L’API de données automatique est désactivée, car tout passe par Laravel.
- **Connexion à la base** : le [pooler en mode session](https://supabase.com/docs/reference/postgres/connection-strings), port 5432, est prévu pour un serveur permanent sur réseau IPv4.
- **Authentification dans Laravel**, et non dans Supabase Auth. Une instance auto-hébergée n’a alors besoin que d’un Postgres standard.
- **Heroku** : une application pour l’API et ses workers, une autre pour le web. Aucun fichier durable n’est écrit sur leur disque.

⚠️ Depuis février 2026, Heroku est en [maintenance sans nouvelles fonctions](https://heroku.com/blog/an-update-on-heroku). Il reste utilisable, mais tout doit tourner dans des images Docker standard pour pouvoir changer d’hébergeur.

## Données, API et règles de calcul

Le heartbeat est la donnée brute : un fichier, un instant, un contexte. Tout le reste se recalcule à partir de lui.

### Tables principales

| Groupe | Tables | Rôle |
| --- | --- | --- |
| Comptes | `users`, `api_keys`, `machines` | Identité, clés hachées, postes |
| Activité | `heartbeats`, `durations`, `daily_summaries` | Brut partitionné par mois, puis agrégats |
| Projets | `projects`, `repositories`, `commits` | Rattachement du temps au code |
| IA | `ai_sessions`, `ai_usage_events`, `model_prices` | Sessions, tokens, tarifs datés |
| Usage | `goals`, `custom_rules`, `external_durations`, `exports` | Objectifs, corrections, imports et exports |
| Équipe | `teams`, `team_members`, `sharing_consents` | Rôles et partage accepté |

### Calcul du temps

1. Trier les heartbeats d’un utilisateur par instant.
2. Si l’écart entre deux heartbeats est inférieur ou égal au délai d’inactivité, l’ajouter au temps.
3. Sinon, fermer la durée et en ouvrir une nouvelle.
4. Découper les jours selon le fuseau horaire de l’utilisateur.

Le délai est réglable, 15 minutes par défaut, [comme chez WakaTime](https://wakatime.com/faq). L’extension envoie un heartbeat au changement de fichier, à l’enregistrement, ou toutes les 2 minutes d’activité.

Exemple : 2 minutes de code, 13 de pause, puis 1 de code donnent 16 minutes avec un délai de 15, mais 3 minutes avec un délai de 10. Ce cas devient un test automatique.

### Deux API

- **`/api/v1`**, la nôtre, décrite en OpenAPI. Le client TypeScript du web et de l’extension en est généré.
- **`/api/wakatime/v1`**, la couche de compatibilité, limitée au nécessaire :

| Méthode | Chemin | Version |
| --- | --- | --- |
| POST | `/users/current/heartbeats` | v0.1 |
| POST | `/users/current/heartbeats.bulk` | v0.1 |
| GET | `/users/current/statusbar/today`, appelée par wakatime-cli, et `/users/current/status_bar/today` | v0.1 |
| GET | `/users/current/summaries` | v0.2 |
| GET | `/users/current/stats/:range` | v0.2 |
| GET | `/users/current/projects` | v0.2 |
| GET | `/users/current/all_time_since_today` | v0.2 |

## Monorepo et documentation

Un nouveau contributeur doit lancer tout le projet en moins de 10 minutes, avec des données de démonstration. pnpm et Turborepo gèrent le TypeScript, Composer gère Laravel.

```text
apps/
  api/                Laravel : API, workers, serveur MCP
  web/                Next.js : site et tableaux de bord
  vscode/             Extension VS Code
packages/
  ui/                 Composants et graphiques partagés
  api-client/         Client TypeScript généré depuis OpenAPI
  config/             Règles ESLint et TypeScript
infra/
  docker/             Images et docker compose
  heroku/             Configuration de déploiement
docs/adr/             Décisions d'architecture
```

**À la racine dès le premier commit public**

- [ ] `README.md` : captures, installation en trois commandes, liens
- [ ] `CONTRIBUTING.md` : installation locale, tests, règles de PR
- [ ] `LICENSE`, `CODE_OF_CONDUCT.md`, `SECURITY.md`
- [ ] `AGENTS.md` : conventions et commandes pour les agents de code
- [ ] `.env.example` commenté, sans secret
- [ ] Modèles d’issues et de PR, étiquette `good first issue`

La documentation fait partie du site, à l’adresse `/docs` : chaque instance montre celle de sa version. Elle couvre l’installation, l’auto-hébergement, l’API, la vie privée et la création d’un adaptateur IA. Une PR qui change un comportement met à jour sa page.

## Sécurité, confidentialité et qualité

Le serveur ne reçoit jamais de code, de prompt ni de frappe. L’utilisateur peut voir exactement ce qui part de sa machine.

**Sécurité et vie privée**

- Les clés API sont hachées, limitées à un usage et révocables. Celle de l’extension n’écrit que des heartbeats et ne lit que les widgets.
- Le masquage se fait sur le poste, avant l’envoi. Un journal local montre les derniers envois.
- L’export est complet. La suppression du compte efface la production tout de suite et les sauvegardes sous 30 jours.
- Une équipe ne voit que les projets que le membre a acceptés de partager.
- Aucune télémétrie d’usage n’est envoyée par une instance auto-hébergée sans accord.

**Objectifs de qualité**

| Sujet | Cible |
| --- | --- |
| Réception d’un lot de 25 heartbeats | p95 sous 200 ms |
| Tableau de bord sur 30 jours | p95 sous 500 ms côté API |
| Fraîcheur des widgets | Moins de 60 secondes |
| Calcul du temps et des coûts | 95 % de couverture de tests |
| Parcours critiques | Tests de bout en bout : inscription, clé, premier temps affiché |

Ces cibles sont des hypothèses de départ, à confirmer par un test de charge en v0.1. Chaque PR passe par Pint, Larastan, Pest, ESLint, TypeScript, Vitest et Playwright.

## Feuille de route

On passe à la version suivante quand le critère est rempli, pas à une date. Les dates viendront quand vos disponibilités seront connues.

*Diagram: L’IA arrive en v0.2, avant les équipes (Feuille de route : 4 versions, un critère de passage après chacune)*

v0.1 Socle · Extension VS Code · API et calcul du temps · Tableau de bord · Docker\
v0.2 IA et widgets · Sessions et coûts IA · Six widgets · Objectifs · Import et export\
v0.3 Partage · Assistant et MCP · GitHub et GitLab · Rapports, badges · Classements\
v1.0 Équipes · Rôles et partage · Budget IA · Factures · Webhooks et OAuth\
Nous deux l’utilisons\
7 jours sans perte\
10 testeurs externes,\
coûts IA vérifiés\
3 PR externes\
fusionnées\
Audit de sécurité,\
API stable

**Répartition proposée à deux**

- **Personne A** : API Laravel, calcul du temps, base, déploiement.
- **Personne B** : extension VS Code, web Next.js, composants partagés.
- **Ensemble** : contrat OpenAPI, écrit avant le code, et relecture croisée de chaque PR.

**Premier lot de travail**

- [ ] Créer le monorepo, la CI et `docker compose`
- [ ] Écrire le contrat OpenAPI des heartbeats et du résumé du jour
- [ ] Coder le calcul du temps avec ses tests
- [ ] Envoyer un premier heartbeat depuis VS Code
- [ ] Afficher le temps du jour sur le web et dans la barre d’état

## Risques et décisions à prendre

Le risque principal est la fiabilité de l’attribution entre code IA et code humain. Une extension ne sait pas toujours qui a écrit une ligne.

| Risque | Réponse |
| --- | --- |
| Attribution IA incertaine | Afficher « inconnu », et ne se fier qu’aux outils qui déclarent leurs changements |
| Volume de heartbeats | Envoi par lots, partitions mensuelles, agrégats quotidiens |
| Périmètre trop large à deux | Aucune fonction de v0.3 avant le critère de v0.2 |
| Heroku en maintenance | Images Docker testées en CI |
| API WakaTime qui change | Couche de compatibilité isolée, avec tests de contrat |
| Outil perçu comme de la surveillance | Partage accepté par chaque membre, aucun score individuel |
| Marque WakaTime | Nom et logo distincts ; la citer seulement pour dire « compatible » |

**À décider avant de coder**

- [ ] **Nom du projet** : confirmer ou remplacer Tickwise, déjà porté par une application de suivi du temps, puis vérifier marque, GitHub et Marketplace
- [ ] **Licence** : AGPL-3.0 pour l’API et le web, MIT pour l’extension et les paquets, est la proposition. L’AGPL oblige à publier les modifications d’un service en ligne. Tout en MIT serait plus simple.
- [ ] **Instance publique** : en proposer une, ou seulement l’auto-hébergement. Une instance a un coût et des obligations sur les données.
- [ ] **Hébergement du web** : Heroku comme l’API, ou Vercel
- [ ] **Répartition** des rôles A et B, et temps disponible par semaine

Tout code repris de WakaTime, comme son [extension VS Code](https://github.com/wakatime/vscode-wakatime) sous BSD-3-Clause, doit garder son avis de licence. Notre extension est écrite de zéro.

## Sources

Pages publiques consultées ; les fonctions visibles seulement après connexion à WakaTime n’ont pas été testées. « Non recensé » signifie que ces pages n’indiquent pas la fonction ou son offre.

- WakaTime : [accueil](https://wakatime.com/), [tarifs](https://wakatime.com/pricing), [équipes](https://wakatime.com/teams), [objectifs](https://wakatime.com/goals), [intégrations](https://wakatime.com/integrations), [FAQ](https://wakatime.com/faq), [API](https://wakatime.com/developers)
- Code WakaTime : [extension VS Code](https://github.com/wakatime/vscode-wakatime), [wakatime-cli](https://github.com/wakatime/wakatime-cli)
- Alternatives : [Wakapi](https://github.com/muety/wakapi), [Hackatime](https://hackatime.hackclub.com/wakatime-alternative), [Ziit](https://github.com/0pandadev/ziit)
- Technique, lue en extraits de recherche : [Heroku](https://heroku.com/blog/an-update-on-heroku), [connexions Supabase](https://supabase.com/docs/reference/postgres/connection-strings), [télémétrie Claude Code](https://code.claude.com/docs/en/monitoring-usage)
