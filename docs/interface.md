# Direction de l'interface

Demande de l'utilisateur : un site très beau et créatif, avec des composants HeroUI v3, une UX marquante, clair et pas du tout sombre.

## L'idée : la page est une règle graduée

- **Accueil** : le temps du jour en chiffre géant. En dessous, une règle pleine largeur, de bord à bord. Les graduations montent d'une épaisse bande orange, qui est le corps de la règle et porte les heures en noir.
- **Orange = toi, bleu = agents**, partout.
- **Navigation** : chaque lien est posé sur une ligne de base, avec une graduation au-dessus. Celle de la page active est haute et orange. Barre défilante en bas sur mobile.
- **Règle interactive** : au survol, un curseur affiche l'heure, ton temps et celui des agents. Au clavier, `role="slider"` avec les flèches et `aria-valuetext`.
- **Projets** : des rubans dont la longueur est proportionnelle au temps, avec le nom en grand. Pas de grille de cartes identiques.
- **Grands aplats** : fond os `#F7F5EE`, blanc, pêche `#FFE4D8`, glacier `#C9F0FF`, orange plein.
- **Mouvement** : les graduations montent au chargement. Rien si `prefers-reduced-motion`.
- **À éviter** : dégradé violet, verre dépoli, néon, cartes à bord coloré, emoji, slogans.

Couleurs et classes utiles (`tick`, `tape`, `figure`, `title`, `page`, `unknown`) sont dans `apps/web/app/globals.css`. Polices : Schibsted Grotesk, et Commit Mono pour les chiffres.

`docs/maquettes/dashboard-sombre.dc.html` montre le contenu voulu pour l'accueil. Reprends l'information, **pas le fond sombre**.

## Écrans

| Route | Contenu |
| --- | --- |
| `/` | Présentation du produit |
| `/connexion` | Email et mot de passe ; entrée directe en démonstration |
| `/appareil` | Approuver le code affiché par VS Code |
| `/app` | Accueil : règle, projets, objectifs, agents, langages |
| `/app/projets` et `/app/projets/[id]` | Recherche, tri, détail, branches, fichiers, renommage |
| `/app/agents` | Coûts par modèle, projet ou outil ; attribution ; sessions du jour sur une ligne de temps |
| `/app/objectifs` | Progression, création, suppression |
| `/app/assistant` | Questions, réponse en flux, chiffres utilisés affichés |
| `/app/equipe` | Temps d'équipe, budget IA, réglage de ce que je partage |
| `/app/reglages` | Masquage avec aperçu réel de ce qui part ; délai d'inactivité avec exemple recalculé |

Une palette `Ctrl+K` / `Cmd+K` mène à chaque écran et projet. Les états vides donnent l'étape suivante. Les données de démonstration sont signalées.

## HeroUI v3 (3.2.9)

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
- **Six widgets** à réordonner (souris et clavier) et masquer : aujourd'hui, projet en cours, agents IA, objectifs, rythme, langages et fichiers.
- **Commandes** : connexion, pause, ouvrir l'onglet complet, objectif, diagnostic, voir les derniers envois, relier Claude Code.
- Couleurs du thème VS Code actif, webview avec CSP stricte et nonce, aucune notification par défaut, activation sous 100 ms.
- Claude Code exporte ses sessions, tokens et coûts en OpenTelemetry. Vérifie les variables dans sa documentation avant de les écrire.
