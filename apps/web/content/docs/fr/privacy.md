# Ce qui quitte ton ordinateur

Ton code, tes prompts et tes frappes ne partent jamais. Cette page dit ce qui part, et comment en cacher une partie.

## Ce qui est envoyé

| Depuis | Envoyé à ton serveur |
| --- | --- |
| Éditeur de code | Heure, chemin du fichier dans le projet, projet, branche, langage, éditeur, nom de la machine, ligne et colonne du curseur, nombre de lignes, lignes changées |
| Extension de navigateur | Heure, site que tu as choisi, projet sur un site qui héberge du code, type de travail, navigateur, nom de la machine |
| Agents reliés | Ce que l'agent exporte lui-même : sessions, tokens, modèles, durées et coûts, selon l'agent |

## Ce qui n'est jamais envoyé

- Ton code, tes prompts ou tes frappes.
- L'adresse complète ou le titre d'une page web.
- Quoi que ce soit sur un site que tu n'as pas choisi.

Un agent relié envoie ses propres données. On le règle sans ses prompts ni son code, mais lis aussi sa documentation.

## Cacher des noms

Dans Réglages, « Confidentialité », tu peux masquer les fichiers, les dossiers, les branches et les projets. Tu peux aussi donner des dossiers à exclure complètement.

Le masquage se fait **sur ton ordinateur, avant l'envoi**. Le serveur ne voit jamais le vrai nom. D'un fichier masqué, il ne reste que l'extension, pour que le langage compte encore.

## Vérifie toi-même

Chaque extension montre ses derniers envois, mot pour mot. Dans VS Code et JetBrains, choisis « Voir les derniers envois ». Dans Neovim, tape `:Tickwise log`. Dans le navigateur, ouvre les réglages de l'extension.

## Si tu héberges Tickwise pour d'autres

Tu es responsable des données de ton serveur. Le temps de travail lié à une personne est une donnée personnelle dans beaucoup de pays.

- Dis aux personnes ce qui est mesuré, et pourquoi.
- Choisis combien de temps tu gardes les données.
- Utilise https.
- Réponds quand quelqu'un demande à voir ou à supprimer ses données.

Mesurer des salariés suit souvent des règles en plus. Cette page n'est pas un conseil juridique : demande à un avocat pour ton cas. Le texte complet est dans [PRIVACY.md](https://github.com/prince0xdev/tickwise/blob/main/PRIVACY.md).
