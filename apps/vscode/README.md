# Tickwise for VS Code

Tickwise measures your coding time and your AI agents' time. Today's time sits in the status bar. Six widgets show the rest, in your theme's colors. The extension speaks English and French, following VS Code.

## Get started

1. Run "Tickwise: Sign in".
2. Enter your server's address.
3. Check the code in your browser, then approve.

Build and test tasks count too, for as long as VS Code is in front of you and at most 15 minutes each. Put a task in the `build` or `test` group so Tickwise recognizes it. Its command and output are never read.

To measure Claude Code or Codex, run "Tickwise: Link an agent". For Codex, only numbers are sent: tokens, models, durations and a few technical measurements. Its logs are never linked, because they contain your commands and their output.

To measure GitHub Copilot CLI, choose it in the same list: the extension starts it in its own terminal. Only numbers are sent, and your key isn't written to any file. A Copilot started elsewhere isn't measured.

## What leaves your computer

Durations, file names relative to the project, the project, branch, language, machine and line counts. Never your code, prompts or keystrokes.

Your masking settings are applied here, before sending. "Tickwise: Show recent uploads" shows exactly what was sent.

Without a network, everything is kept on disk and sent later.

---

# Tickwise pour VS Code

Tickwise mesure ton temps de code et celui de tes agents IA. Le temps du jour est dans la barre d'état. Six widgets montrent le reste, dans les couleurs de ton thème.

## Commencer

1. Lance « Tickwise : Se connecter ».
2. Donne l'adresse de ton serveur.
3. Vérifie le code dans ton navigateur, puis approuve.

Les tâches de compilation et de tests comptent aussi, tant que VS Code est devant toi, et 15 minutes au plus chacune. Range la tâche dans le groupe `build` ou `test` pour que Tickwise la reconnaisse. Sa commande et son résultat ne sont jamais lus.

Pour mesurer Claude Code ou Codex, lance « Tickwise : Relier un agent ». Pour Codex, seuls des nombres partent : tokens, modèles, durées et quelques mesures techniques. Ses journaux ne sont jamais reliés, car ils contiennent tes commandes et leur résultat.

Pour mesurer GitHub Copilot CLI, choisis-le dans la même liste : l'extension le démarre dans son propre terminal. Seuls des nombres partent, et ta clé n'est écrite dans aucun fichier. Un Copilot démarré ailleurs n'est pas mesuré.

## Ce qui part de ton poste

Des durées, des noms de fichiers relatifs au projet, le projet, la branche, le langage, la machine et des nombres de lignes. Jamais le contenu du code, tes prompts ou tes frappes.

Tes réglages de masquage sont appliqués ici, avant l'envoi. « Tickwise : Voir les derniers envois » montre exactement ce qui est parti.

Sans réseau, tout est gardé sur le disque puis envoyé plus tard.
