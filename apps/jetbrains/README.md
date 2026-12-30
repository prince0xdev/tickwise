# Tickwise for JetBrains IDEs

Tickwise measures your coding time and your AI agents' time, in IntelliJ IDEA, PhpStorm, WebStorm, PyCharm and the other JetBrains IDEs (2024.3 or later). Today's time sits in the status bar. Six widgets show the rest, in your theme's colors.

![Tickwise inside IntelliJ IDEA: the full tab and the side panel](../web/public/images/jetbrains-en.webp)

## Get started

1. In the Tools menu, open Tickwise, then "Sign in".
2. Enter your server's address.
3. Check the code in your browser, then approve.

Builds and tests started from the IDE count too, for as long as the IDE is in front of you and at most 15 minutes each. Their names and output are never read.

To measure Claude Code or Codex, choose "Link an agent". To measure GitHub Copilot CLI, choose it in the same list: the plugin starts it in the Run window. Your key isn't written to any file, and a Copilot started elsewhere isn't measured.

## What leaves your computer

The same as the VS Code extension: durations, file names relative to the project, the project, branch, language, machine and line counts. Never your code, prompts or keystrokes. Your masking settings are applied here, before sending. "Show recent uploads" shows exactly what was sent. The key is kept in the IDE's password safe.

An exclusion that isn't a valid regular expression blocks uploads until you fix it: nothing you wanted to hide can slip through.

## Build it

You need Java 21, Node.js 22 and pnpm. From the root of the repository:

```bash
pnpm install
pnpm demo:jetbrains
```

`src/main/kotlin/…/core` holds the rules and doesn't depend on the IDE. `src/main/kotlin/…/ide` talks to it. The widgets' page comes from `apps/vscode`. The tests run with `./gradlew test`.

---

# Tickwise pour les IDE JetBrains

Tickwise mesure ton temps de code et celui de tes agents IA dans IntelliJ IDEA, PhpStorm, WebStorm, PyCharm et les autres IDE JetBrains (2024.3 ou plus récent).

1. Dans le menu Tools, ouvre Tickwise, puis « Se connecter ».
2. Donne l'adresse de ton serveur.
3. Vérifie le code dans ton navigateur, puis approuve.

Les compilations et les tests lancés depuis l'IDE comptent aussi, tant qu'il est devant toi, et 15 minutes au plus chacun. Leur nom et leur résultat ne sont jamais lus.

Pour mesurer Claude Code ou Codex, choisis « Relier un agent ». Pour mesurer GitHub Copilot CLI, choisis-le dans la même liste : le plugin le démarre dans la fenêtre Run. Ta clé n'est écrite dans aucun fichier, et un Copilot démarré ailleurs n'est pas mesuré.

Il envoie la même chose que l'extension VS Code : des durées et des noms, jamais ton code, tes prompts ou tes frappes. Le masquage se fait ici, avant l'envoi. La clé reste dans le coffre de l'IDE. Une exclusion illisible bloque l'envoi tant qu'elle n'est pas corrigée.

Pour le construire, il faut Java 21, Node.js 22 et pnpm : `pnpm demo:jetbrains`.
