# Quand quelque chose ne va pas

Commence par ton extension : dans VS Code, lance « Tickwise : Diagnostic ». Dans un IDE JetBrains, c'est dans le menu Tools. Dans Neovim, tape `:Tickwise status`.

## Mon temps ne s'affiche pas

- L'extension est-elle connectée, et pas en pause ?
- Le fichier est-il enregistré sur le disque ? Un fichier jamais enregistré n'est pas mesuré.
- Le dossier est-il exclu, dans Réglages, « Confidentialité » ou dans les réglages de l'extension ?
- Une exclusion est-elle mal écrite ? Dans un IDE JetBrains, une expression régulière cassée bloque tous les envois jusqu'à ce que tu la corriges, pour que rien de ce que tu voulais cacher ne passe.

## Le total semble trop bas

Une pause plus longue que la limite est retirée. Lis [comment le temps est compté](/docs/time), puis change la limite dans Réglages, « Temps » si elle ne te va pas.

## Des noms affichent « masqué »

Tu as activé leur masquage. Le mot reste en français dans toutes les langues, car c'est ce que ton extension a vraiment envoyé.

## Un projet apparaît deux fois

Son dossier a peut-être deux noms, sur deux ordinateurs par exemple. Ouvre l'un des deux sur le site et fusionne-le avec l'autre. Pour la suite, ajoute une règle dans Réglages, « Corrections ».

## Je n'arrive pas à me connecter

- **L'API ne répond pas** : le site ne trouve pas l'adresse donnée dans `TICKWISE_API_URL`. Vérifie-la depuis la machine qui fait tourner le site.
- **Le code a expiré** : recommence depuis l'extension pour en avoir un nouveau.
- **Derrière un proxy**, les requêtes sont refusées si l'en-tête `Host` d'origine est perdu. Vois [l'hébergement](/docs/self-hosting).

## Mon agent n'est pas mesuré

Relance-le après l'avoir relié. Pour Copilot CLI, seul celui que démarre l'extension compte. Vois [comment relier un agent](/docs/agents).

## Toujours bloqué ?

[Ouvre une issue](https://github.com/prince0xdev/tickwise/issues) avec le diagnostic de ton extension. Enlève d'abord ce qui est privé, et ne colle jamais une clé. Pour un problème de sécurité, écris plutôt [en privé](https://github.com/prince0xdev/tickwise/blob/main/SECURITY.md).
