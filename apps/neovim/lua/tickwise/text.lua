-- The few sentences Neovim shows by itself. All the others come from the helper.
local texts = {
  en = {
    no_node = 'Tickwise needs Node.js 20 or later. Install it, or give its path: setup({ node = "/path/to/node" }).',
    no_helper = 'Tickwise is not built. In the project’s folder, run "pnpm build:neovim", then load the folder it shows.',
    stopped = 'Tickwise stopped. It starts again in a minute, and nothing is lost.',
    server = 'Address of your Tickwise server: ',
    key = 'API key (it starts with tw_): ',
    insecure = 'This address is not encrypted. Your key and your statistics can be read on the network.',
    choices = '&Cancel\n&Continue anyway',
    approve = 'Approve the connection in your browser. Check that the code is %s\n%s',
    unknown = 'Unknown command: %s. Try one of these: %s',
    pending = '%d waiting on this computer',
    close = 'q: close',
  },
  fr = {
    no_node = 'Tickwise a besoin de Node.js 20 ou plus récent. Installe-le, ou donne son chemin : setup({ node = "/chemin/vers/node" }).',
    no_helper = 'Tickwise n’est pas construit. Dans le dossier du projet, lance « pnpm build:neovim », puis charge le dossier affiché.',
    stopped = 'Tickwise s’est arrêté. Il repart dans une minute, et rien n’est perdu.',
    server = 'Adresse de ton serveur Tickwise : ',
    key = 'Clé API (elle commence par tw_) : ',
    insecure = 'Cette adresse n’est pas chiffrée. Ta clé et tes statistiques peuvent être lues sur le réseau.',
    choices = '&Annuler\n&Continuer quand même',
    approve = 'Approuve la connexion dans ton navigateur. Vérifie que le code est bien %s\n%s',
    unknown = 'Commande inconnue : %s. Essaie plutôt : %s',
    pending = '%d en attente sur ce poste',
    close = 'q : fermer',
  },
}

local M = { all = texts }
function M.language()
  local env = vim.env
  return (env.LC_ALL or env.LC_MESSAGES or env.LANG or vim.v.lang or ''):lower():match('^fr') and 'fr' or 'en'
end
function M.get(name) return texts[M.language()][name] end
return M
