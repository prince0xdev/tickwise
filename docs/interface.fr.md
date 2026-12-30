# Direction de l'interface

[English](interface.md) | Français

Demande du propriétaire : un vrai tableau de bord, et une page d'accueil très professionnelle avec de la 3D légère, des animations et des images. Clair, original, jamais copié. Les règles complètes sont dans la skill `design`.

## Le tableau de bord

- **Cadre** : barre latérale beige avec icônes et noms, barre du haut fixe, feuille claire arrondie, cartes blanches. 
- **Mobile** : la barre du haut et le titre forment un aplat beige arrondi. Le premier chiffre s'affiche en très grand, les autres en lignes aérées. L'accueil s'ouvre sur la couronne 3D de ta vraie journée, qui tourne au doigt. Barre flottante en bas : quatre écrans et le menu.
- **La règle graduée** reste la signature : axe du graphique d'activité, cadran de 24 heures, jauges, page active dans le menu.
- **Orange = toi, bleu = agents**, partout. Les langages ont leur propre palette.
- **Graphiques** : survol, flèches du clavier, légende et valeurs lisibles sans survol.
- **À éviter** : dégradé violet, verre dépoli, néon, cartes à bord coloré, emoji, slogans.

Composants : `PageHeader`, `Panel`, `Stat`, `Loaded` dans `components/ui.tsx`, et `components/charts.tsx`. Couleurs dans `app/globals.css`. Polices : Schibsted Grotesk, et Commit Mono pour les chemins et les branches.

## La page d'accueil

- **La couronne** : la journée d'exemple devient une règle circulaire en 3D. Un tour fait 24 heures, chaque plot est un quart d'heure. Une image fixe la remplace pendant le chargement, sans WebGL ou en mouvement réduit.
- **Animations** au défilement avec gsap. Tout reste visible sans elles.
- **Images** : rendus 3D de la marque et vraies captures du produit, dans `public/images`.

## Écrans

| Route | Contenu |
| --- | --- |
| `/` | Présentation du produit |
| `/sign-in` | Email et mot de passe, ou GitHub si le serveur le propose ; entrée directe en démonstration |
| `/docs`, `/docs/[page]` | Documentation : guides, routes de l'API, avancement, nouveautés |
| `/device` | Approuver le code affiché par VS Code |
| `/authorize` | Ce qu'une application peut voir et modifier, et où la personne ira ensuite, avant d'accepter ou de refuser |
| `/sign-up`, `/password`, `/verify-email`, `/unsubscribe` | Compte : création, mot de passe oublié, liens reçus par email |
| `/u/[username]` | Profil public, seulement si la personne l'a activé |
| `/app` | Accueil : chiffres clés, activité, cadran ou calendrier, projets, langages, objectifs, agents |
| `/app/journal` | Une journée : déroulé, blocs de travail, réunions, résumé à relire |
| `/app/analysis` | Une période libre, par projet, branche, fichier, langage, catégorie ou machine |
| `/app/projects` et `/app/projects/[id]` | Recherche, tri, détail, branches, fichiers, modification, dépôt relié, archivage, fusion |
| `/app/agents` | Coûts par modèle, projet ou outil ; attribution ; sessions du jour sur une ligne de temps |
| `/app/goals` | Progression, création, suppression |
| `/app/assistant` | Questions, réponse en flux, chiffres utilisés affichés |
| `/app/leaderboards` | Classement public et classements privés, sur inscription volontaire |
| `/app/team` | Temps d'équipe, budget IA, ce que je partage, membres et rôles, tableaux |
| `/app/invoices` et `/app/invoices/[id]` | Brouillon depuis le temps mesuré, lignes modifiables, émission, PDF |
| `/app/settings/[section]` | Compte, clés et machines, import et export, corrections, rapports, profil et badges, intégrations, assistant et MCP, développeurs |
| `/app/settings` | Masquage avec aperçu réel de ce qui part ; délai d'inactivité avec exemple recalculé |

Une palette `Ctrl+K` / `Cmd+K` mène à chaque écran et projet. Les états vides donnent l'étape suivante. Les données de démonstration sont signalées.

## Extension de navigateur

- Fenêtre de 360 px : le temps du jour, la journée sur une règle, puis un interrupteur pour le site affiché.
- Réglages : serveur, sites mesurés, ce qui part, derniers envois mot pour mot.
- Mêmes couleurs que le site, composants HeroUI v3. Un point orange sur l'icône quand le site est mesuré.

## Application installable

- Le site s'installe sur téléphone et ordinateur. Raccourcis : Journal, Agents IA, Objectifs.
- Réglages, Applications : la marche à suivre dépend de l'appareil. Aucune fenêtre ne s'ouvre toute seule.
- Sans serveur, une page claire le dit et recharge dès le retour du réseau.

## Langues

- Anglais et français. L'anglais est écrit dans le code, le français dans `french.ts`. Les adresses du site sont en anglais seulement.
- La langue se change sur l'accueil public, la connexion, le menu du compte et la page Compte. Son nom est toujours écrit dans sa propre langue.
- Les captures de l'accueil existent dans les deux langues : `apercu*` et `vscode*` en français, `overview*` et `vscode*-en` en anglais.
- Formats : `4 h 32`, `16 h 31`, `45 %` en français ; `4h 32m`, `16:31`, `45%` en anglais. Toujours par les fonctions de `packages/core/src/format.ts`.

## HeroUI v3 (3.2.9)

- Aucun composant natif : boutons, champs, dates, listes, tableaux et formulaires viennent de HeroUI. `apps/web/test/heroui.test.ts` le vérifie. Seul le choix d'un fichier passe par React Aria, la base de HeroUI, qui n'a pas ce composant.
- Pas de fournisseur global. Les composants sont composés : `Tabs.List`, `Meter.Track`, `Modal.Backdrop`, `Select.Popover`.
- Variantes de `Button` : `primary`, `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`.
- Pour un lien en forme de bouton : `buttonVariants()` sur `next/link`.
- En cas de doute, lis les types dans `apps/web/node_modules/@heroui/react/dist/components/<nom>/`.

## Extension VS Code

- **Collecte** : heartbeat au changement de fichier, à l'enregistrement, ou toutes les 2 minutes d'activité dans le même fichier.
- **Hors ligne** : file durable sur disque, envoi par lots de 100, délai croissant, UUID contre les doublons.
- **Attribution** : une insertion de plusieurs lignes d'un coup est « inconnue ».
- **Connexion** : code à approuver sur le web, ou clé collée. Clé dans `SecretStorage`.
- **Barre d'état** : temps du jour, détail au survol, état à jour, hors ligne ou erreur.
- **La couronne** : le widget « Aujourd'hui » dessine la journée en relief, en SVG et aux couleurs du thème. Aucune bibliothèque 3D dans l'extension.
- **Aéré** : dans le panneau, les widgets sont séparés par un trait, sans boîte. Leurs commandes sortent au survol ou au clavier. Dans l'onglet complet, ce sont des cartes.
- **Six widgets** à réordonner (souris et clavier) et masquer : aujourd'hui, projet en cours avec ses branches du jour, agents IA, objectifs, rythme, langages et fichiers.
- **Commandes** : connexion, pause, ouvrir l'onglet complet, objectif, diagnostic, voir les derniers envois, relier un agent (Claude Code ou Codex) ou démarrer Copilot CLI.
- Couleurs du thème VS Code actif, webview avec CSP stricte et nonce, aucune notification par défaut, activation sous 100 ms.
- Claude Code exporte ses sessions, tokens et coûts en OpenTelemetry. Vérifie les variables dans sa documentation avant de les écrire.
