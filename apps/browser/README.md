# Tickwise for browsers

Measures your working time on the sites you choose: GitHub, documentation, your local site. Works in Chrome, Edge, Brave and Opera. The Firefox build exists but has not been tried yet.

## Try it

`pnpm demo` in one terminal, `pnpm demo:browser` in another, then follow the steps shown.

## Privacy

- No access by default. You add a site, the browser asks you, and Tickwise can see that site only.
- It sends the site's name, the time and, on GitHub, GitLab, Bitbucket and Codeberg, the project's name. Never the full address, title or content.
- Private windows are never measured. No script runs inside pages.
- An orange dot on the icon means the current site is being measured.
- The masking set in your account applies before sending. The settings page shows recent uploads word for word.

## Code

`src/sites.ts` reads an address, `src/collector.ts` sets the pace, `src/background.ts` ties everything together. The popup and settings page use HeroUI v3. Sending and masking are shared with VS Code in `packages/core`.

---

# Tickwise pour navigateur

Mesure ton temps de travail sur les sites que tu choisis : GitHub, une documentation, ton site local. Marche dans Chrome, Edge, Brave et Opera. La version Firefox existe, mais n'a pas encore été essayée.

## Essayer

`pnpm demo` dans un terminal, `pnpm demo:browser` dans un autre, puis suis les étapes affichées.

## Vie privée

- Aucun accès au départ. Tu ajoutes un site, le navigateur te demande ton accord, et Tickwise ne voit que lui.
- Il envoie le nom du site, l'heure et, sur GitHub, GitLab, Bitbucket et Codeberg, le nom du projet. Jamais l'adresse complète, le titre ou le contenu.
- La navigation privée n'est jamais mesurée. Aucun script ne tourne dans les pages.
- Un point orange sur l'icône : le site affiché est mesuré.
- Le masquage réglé dans ton compte s'applique avant l'envoi. Les réglages montrent les derniers envois mot pour mot.
