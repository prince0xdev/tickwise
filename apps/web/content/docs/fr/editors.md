# Les extensions

Une extension voit quand tu travailles et l'envoie à ton serveur. Toutes suivent les mêmes règles pour le temps et la vie privée.

## Se connecter

C'est pareil partout :

1. Lance la commande « Se connecter » de ton outil.
2. Donne l'adresse de ton serveur. C'est celle de l'API, pas toujours celle du site.
3. Vérifie le code dans ton navigateur, puis approuve.

Tu peux aussi coller une clé, créée sur le site dans Réglages, « Clés et machines ». Choisis « Un éditeur ou un terminal » pour qu'elle ait les bonnes permissions.

## VS Code

Le temps du jour est dans la barre d'état. Six widgets montrent le reste, dans les couleurs de ton thème.

![Tickwise dans VS Code : le panneau et l'onglet complet](/images/vscode.webp)

| Commande | Ce qu'elle fait |
| --- | --- |
| Tickwise : Se connecter | Relie cet éditeur à ton serveur |
| Tickwise : Ouvrir l'onglet complet | Montre les widgets en grand |
| Tickwise : Mettre en pause | Arrête la mesure jusqu'à ce que tu reprennes |
| Tickwise : Relier un agent | Mesure [tes agents IA](/docs/agents) |
| Tickwise : Voir les derniers envois | Montre exactement ce qui est parti |
| Tickwise : Diagnostic | T'aide à trouver ce qui ne va pas |

Les tâches de compilation et de tests comptent aussi, tant que VS Code est devant toi, et 15 minutes au plus chacune. Range la tâche dans le groupe `build` ou `test` pour que Tickwise la reconnaisse.

## IDE JetBrains

Le plugin marche dans IntelliJ IDEA, PhpStorm, WebStorm, PyCharm et les autres, à partir de la version 2024.3. Tout est dans le menu Tools, sous Tickwise.

![Tickwise dans IntelliJ IDEA : l'onglet complet et le panneau](/images/jetbrains-en.webp)

Les compilations et les tests lancés depuis l'IDE comptent, avec les mêmes limites que dans VS Code.

## Neovim

Il faut Neovim 0.9 ou plus récent, et Node.js 20 ou plus récent.

![Tickwise dans Neovim : la journée dans une petite fenêtre](/images/neovim-en.webp)

| Commande | Ce qu'elle fait |
| --- | --- |
| `:Tickwise` | Montre ta journée |
| `:Tickwise connect` | Te connecte par le navigateur |
| `:Tickwise pause` | Arrête la mesure, dans tous les Neovim de cet ordinateur |
| `:Tickwise log` | Montre exactement ce qui est parti |

Pour voir le temps du jour dans ta ligne d'état :

```lua
vim.o.statusline = "%f %m%= Tickwise %{v:lua.require'tickwise'.status()} "
```

## Un autre éditeur

S'il a un plugin WakaTime, il peut envoyer à Tickwise. Voir [comment le régler](/docs/integrations).

## Navigateur

L'extension de navigateur mesure seulement les sites que tu choisis, un par un. Elle envoie le nom du site, l'heure et, sur un site qui héberge du code, le nom du projet. Jamais l'adresse complète, le titre ou le contenu d'une page.

Elle marche dans Chrome, Edge, Brave et Opera. Une version Firefox existe, mais n'a pas encore été essayée.

## Sans réseau

Ton activité attend sur ton ordinateur, puis part quand le réseau revient. Chaque entrée a son propre numéro : rien ne compte deux fois.
