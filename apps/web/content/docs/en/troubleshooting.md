# When something is wrong

Start with your extension: in VS Code, run "Tickwise: Diagnostics". In a JetBrains IDE, it is in the Tools menu. In Neovim, type `:Tickwise status`.

## My time doesn't show up

- Is the extension signed in, and not paused?
- Is the file saved on disk? Files that were never saved aren't measured.
- Is the folder excluded, in Settings, "Privacy" or in the extension's own settings?
- Is an exclusion written wrong? In a JetBrains IDE, a broken regular expression stops every upload until you fix it, so that nothing you wanted to hide slips through.

## The total looks too low

A pause longer than the idle limit is taken out. Read [how time is counted](/docs/time), then change the limit in Settings, "Time" if it doesn't suit you.

## Some names say "masqué"

You turned on masking for them. The word stays in French in every language, because it is what your extension really sent.

## A project appears twice

Its folder may have two names, on two computers for example. Open one of them on the website and merge it with the other. For the future, add a rule in Settings, "Corrections".

## I can't sign in

- **"The API can't be reached"**: the website doesn't find the address in `TICKWISE_API_URL`. Check it from the machine that runs the website.
- **The code has expired**: start again from the extension to get a new one.
- **Behind a proxy**, requests are refused if the original `Host` header is lost. See [hosting](/docs/self-hosting).

## My agent isn't measured

Restart it after linking it. For Copilot CLI, only the one started by the extension counts. See [linking an agent](/docs/agents).

## Still stuck?

[Open an issue](https://github.com/prince0xdev/tickwise/issues) with your extension's diagnostics. Remove anything private first, and never paste a key. For a security problem, write [in private](https://github.com/prince0xdev/tickwise/blob/main/SECURITY.md) instead.
