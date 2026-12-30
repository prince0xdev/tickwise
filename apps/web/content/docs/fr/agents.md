# Relier un agent IA

Un agent relié envoie ses propres nombres à ton serveur : sessions, tokens, modèles et durées. Tu le relies depuis VS Code ou un IDE JetBrains.

## Ce qui marche aujourd'hui

| Agent | Comment | Ce que tu obtiens |
| --- | --- | --- |
| Claude Code | « Relier un agent » | Sessions, projets, tokens, modèles, durées, lignes, coût |
| Codex | « Relier un agent » | Tokens, modèles, durées |
| GitHub Copilot CLI | Démarré par l'extension | Tokens, modèles, durées, lignes |
| Gemini CLI | Pas relié | Il met l'email de ton compte sur chaque mesure |
| Cursor, Copilot dans VS Code | Pas encore | [Ton aide est la bienvenue](https://github.com/prince0xdev/tickwise/issues/24) |

> Ces liens ont été essayés avec le serveur de test et de faux modèles, pas encore avec de vrais comptes.

## Claude Code et Codex

1. Lance « Tickwise : Relier un agent » et choisis l'agent.
2. Lis ce qui sera ajouté à son fichier de réglages, puis accepte.
3. Relance l'agent.

L'extension écrit ta clé Tickwise dans ce fichier, lisible par toi seul. Elle te prévient d'abord si un export existant va être remplacé. Seuls des nombres sont reliés, jamais les journaux, où peuvent se trouver des prompts et des commandes. Tes autres réglages ne changent pas.

Pour annuler, relance la même commande.

Tu as relié Claude Code avec la version 0.1.0-preview.1 ? Relie-le à nouveau : cette version reliait aussi ses journaux.

## GitHub Copilot CLI

Copilot n'a pas de fichier de réglages pour ça. L'extension le démarre donc pour toi, dans son propre terminal, avec les bonnes variables. Ta clé n'est écrite dans aucun fichier.

Un Copilot démarré ailleurs n'est pas mesuré.

## Du temps sans projet

Aucun agent ne dit sur quel projet il travaille. Pour Claude Code, l'extension le trouve : le nom du fichier de la session suffit, et ce fichier n'est jamais ouvert. Démarre Claude Code dans le dossier ouvert dans ton éditeur. Le nom du projet suit tes choix de masquage.

Le temps de Codex et de Copilot CLI s'affiche sans projet.

## Temps d'agent et temps de calendrier

Trois agents qui travaillent ensemble pendant une heure font 3 heures d'agent, mais 1 heure au calendrier. Tickwise montre les deux, et ne les ajoute jamais à ton temps.

## Le coût est une estimation

Tickwise multiplie les tokens par le prix connu du modèle ce jour-là. Ta vraie facture peut être différente, par exemple si tu paies un abonnement.
