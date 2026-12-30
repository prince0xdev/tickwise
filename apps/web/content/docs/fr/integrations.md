# Relier tes autres outils

Tickwise peut reprendre ton historique, et travailler avec tes dépôts, ton calendrier, tes canaux et tes agents.

> Ces écrans sont construits et essayés avec le serveur de test seulement. Les vrais comptes seront reliés quand le serveur existera.

## Reprendre ton historique WakaTime

1. Dans tes réglages WakaTime, demande l'export « heartbeats ».
2. Dans Tickwise, ouvre Réglages, « Import et export », et déposes-y le fichier JSON.
3. Vérifie le nombre de jours trouvés, puis importe.

Le fichier est lu sur ton ordinateur avant l'envoi. L'importer deux fois ne compte jamais rien en double.

## Utiliser un outil fait pour WakaTime

Les éditeurs sans extension Tickwise, comme Vim, Emacs, Sublime Text ou Xcode, peuvent envoyer avec leur plugin WakaTime.

1. Ouvre Réglages, « Clés et machines », puis « Nouvelle clé », et choisis « Un outil fait pour WakaTime ».
2. Copie le texte affiché dans le fichier `.wakatime.cfg` de ton dossier personnel, à la place des mêmes lignes.
3. Relance ton éditeur.

> Ces outils ne lisent pas les règles de masquage de Tickwise. Le texte à copier contient les choix faits ici : si tu les changes plus tard, change aussi ce fichier. Il leur demande aussi de ne pas envoyer le chemin complet de tes dossiers.

Ton temps va alors dans Tickwise à la place de WakaTime. Pour garder les deux, laisse ton adresse et ta clé dans `[settings]`, ajoutes-y `hide_project_folder = true` pour ne pas envoyer le chemin complet de tes dossiers, puis ajoute ceci avec ton adresse et ta clé Tickwise :

```ini
[api_urls]
.* = https://tickwise.example.com/api/wakatime/v1|YOUR_KEY
```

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
