# Tickwise, c'est quoi

Tickwise mesure ton temps de code et celui de tes agents IA, et les montre à la même échelle. Il est open source et fait pour tourner sur ton propre serveur.

> Tickwise est en construction. Le site et les extensions marchent aujourd'hui avec des données d'exemple. Le serveur qui garde les vraies données n'est pas encore écrit : tu ne peux donc pas encore mesurer ton propre temps.

## Comment tout s'assemble

| Partie | Ce qu'elle fait | État |
| --- | --- | --- |
| Extensions | Voient quand tu travailles, masquent ce que tu veux cacher, puis envoient | Marchent avec le serveur de test |
| Serveur | Reçoit l'activité, calcule le temps, garde les données | En cours d'écriture |
| Site | Montre tes journées, projets, agents et objectifs | Marche avec le serveur de test |

Tout parle à ton serveur, et seulement à lui. Il n'y a pas de serveur Tickwise central, et le projet ne reçoit aucune donnée de toi.

## Deux horloges

Ton temps est en **orange**. Celui de tes agents est en **bleu**. Ils ne s'additionnent jamais : un agent qui travaille pendant que tu lis compte sur sa propre horloge.

Quand Tickwise n'est pas sûr de l'auteur d'une ligne, il dit « inconnu ». Il ne devine jamais en faveur de l'IA.

## Et maintenant

- Tu découvres ? [Essaie avec des données d'exemple](/docs/install). Ça prend quelques minutes.
- Tu veux savoir ce qui quitte ton ordinateur ? Lis [la page vie privée](/docs/privacy).
- Tu veux construire quelque chose ? Commence par [l'API](/docs/api).
