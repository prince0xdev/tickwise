# Relier tes autres outils

Tickwise peut reprendre ton historique, et travailler avec tes dépôts, ton calendrier, tes canaux et tes agents.

> Ces écrans sont construits et essayés avec le serveur de test seulement. Les vrais comptes seront reliés quand le serveur existera.

## Reprendre ton historique WakaTime

1. Dans tes réglages WakaTime, demande l'export « heartbeats ».
2. Dans Tickwise, ouvre Réglages, « Import et export », et déposes-y le fichier JSON.
3. Vérifie le nombre de jours trouvés, puis importe.

Le fichier est lu sur ton ordinateur avant l'envoi. L'importer deux fois ne compte jamais rien en double.

## Emporter tes données

Le même écran prépare un export en CSV ou en JSON : le total de chaque jour, ou chaque signal d'activité. Tu peux aussi y effacer une période.

## Dépôts, calendrier et Slack

Dans Réglages, « Intégrations », tu peux relier :

- **GitHub et GitLab**, pour voir le temps passé par commit et par pull request ;
- **Les calendriers Google et Microsoft**, pour voir tes réunions à côté de ton travail ;
- **Slack**, pour recevoir ton rapport dans un canal.

Tickwise lit les noms de dépôts, les commits et les heures de réunion. Jamais ton code.

## L'assistant

Il répond à des questions comme « Où est passé mon temps cette semaine ? », et montre les chiffres utilisés. Tu choisis le modèle dans Réglages, « Assistant et MCP » : un fournisseur avec ta propre clé, ou un serveur compatible sur ta machine, comme Ollama.

Seules ta question et tes statistiques partent vers ce modèle. Sans modèle, le reste de Tickwise marche pareil.

## Tes agents, avec MCP

Ton agent peut lire ton temps, jamais l'écrire. La même page de réglages te donne la configuration à copier. Crée-lui une clé en lecture seule.

## Webhooks

Dans Réglages, « Développeurs », donne une adresse https. Tickwise l'appellera quand quelque chose arrive : un objectif atteint, un seuil de budget IA dépassé, un rapport prêt.

Chaque appel est signé. Vérifie la signature avec le secret affiché à la création du webhook, pour que personne ne se fasse passer pour ton serveur.
