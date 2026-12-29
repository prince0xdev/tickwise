# Privacy

English | [Français](#en-français)

This page describes what the Tickwise software does. **The person or company that runs a Tickwise server is responsible for the data on it.** The Tickwise project receives nothing: there is no central server, and the software sends us no usage data.

## What the extensions send to your server

| From | Sent |
| --- | --- |
| Code editor | Time, file path relative to the project, project, branch, language, editor, machine name, cursor line and column, number of lines, lines changed |
| Browser extension | Time, the site you chose, the project on a code hosting site, the kind of work, the browser, machine name |
| Linked agents | What the agent exports itself: sessions, tokens, models, durations and costs, depending on the agent |

## What they never send

- Your code, your prompts or your keystrokes.
- The full address or the title of a web page, or anything about a site you didn't choose.

An agent you link sends its own data. We set it up without its prompts and code, and the extension warns you if a setting would add them. Check that agent's own documentation too.

## Your choices

- **Mask** file, folder, branch and project names. Masking happens on your machine, before sending.
- **Exclude** folders, or pause at any time.
- **See** exactly what was sent: "Tickwise: Show recent uploads" in the editor, or `:Tickwise log` in Neovim.
- **Unlink** an agent or disconnect at any time.

Without a network, activity waits on your computer until it can be sent.

## If you host Tickwise for other people

Working time linked to a person is personal data in many countries, for example under the GDPR in Europe. Before you start, tell people what is collected and why, choose how long you keep it, use https, and answer requests to see or delete data. Measuring employees often has extra rules. Ask a lawyer about your own case: this page is not legal advice.

## En français

**La personne ou l'entreprise qui héberge un serveur Tickwise est responsable des données qui s'y trouvent.** Le projet Tickwise ne reçoit rien : il n'y a pas de serveur central.

Les extensions envoient à ton serveur des durées, des noms de fichiers relatifs au projet, le projet, la branche, le langage, l'outil, la machine et des nombres de lignes. Le navigateur envoie seulement les sites que tu as choisis. Elles n'envoient jamais ton code, tes prompts, tes frappes, ni l'adresse complète ou le titre d'une page. Un agent relié envoie ses propres mesures.

Tu peux masquer les noms, exclure des dossiers, mettre en pause, délier un agent et voir ce qui est parti.

Si tu héberges Tickwise pour d'autres, le temps de travail d'une personne est souvent une donnée personnelle (RGPD en Europe). Préviens les personnes, fixe une durée de conservation, utilise https et réponds aux demandes d'accès ou de suppression. Mesurer des salariés suit souvent des règles en plus. Cette page n'est pas un conseil juridique.
