/** Adresse que la commande « Tickwise : Essayer la démo » de l'extension utilise. */
const EXTENSION_API = 'http://127.0.0.1:8000';

/** Tout ce qu'il faut pour essayer Tickwise, affiché par `pnpm demo`. */
export function demoGuide({ language = 'fr', ...options }) { return language === 'en' ? inEnglish(options) : inFrench(options); }

function inFrench({ siteUrl, apiUrl, account, key, data }) {
  const connect = apiUrl === EXTENSION_API
    ? '3. Dans VS Code : Ctrl+Maj+P (Cmd+Maj+P sur Mac), puis « Tickwise : Essayer la démo »'
    : `3. Dans VS Code : « Tickwise : Se connecter », adresse ${apiUrl}, puis « Coller une clé API » : ${key}`;
  const line = '─'.repeat(72);
  return `
${line}
  TICKWISE EST PRÊT

  LE SITE
    Adresse        ${siteUrl}/connexion
    Email          ${account.email}
    Mot de passe   ${account.password}
    Un bouton remplit le compte pour toi. Aucun autre compte ne marche ici.

  L'EXTENSION VS CODE
    1. Laisse ce terminal ouvert et ouvres-en un deuxième
    2. pnpm demo:vscode
    ${connect}

  L'EXTENSION DE NAVIGATEUR
    1. pnpm demo:browser, puis suis les étapes affichées
    2. Clique sur l'icône Tickwise, puis « Essayer la démo »

  LE SERVEUR DE TEST
    Adresse        ${apiUrl}
    Clé API        ${key}
    Données        ${data ? 'dossier data/ (change un fichier, puis relance)' : 'exemple intégré (dossier data/ sur la branche demo)'}

  Tout est gardé en mémoire et disparaît à l'arrêt. Ctrl+C pour arrêter.
${line}
`;
}

function inEnglish({ siteUrl, apiUrl, account, key, data }) {
  const connect = apiUrl === EXTENSION_API
    ? '3. In VS Code: Ctrl+Shift+P (Cmd+Shift+P on Mac), then "Tickwise: Try the demo"'
    : `3. In VS Code: "Tickwise: Sign in", address ${apiUrl}, then "Paste an API key": ${key}`;
  const line = '─'.repeat(72);
  return `
${line}
  TICKWISE IS READY

  THE WEBSITE
    Address        ${siteUrl}/connexion
    Email          ${account.email}
    Password       ${account.password}
    A button fills in the account for you. No other account works here.

  THE VS CODE EXTENSION
    1. Keep this terminal open and open a second one
    2. pnpm demo:vscode
    ${connect}

  THE BROWSER EXTENSION
    1. pnpm demo:browser, then follow the steps it shows
    2. Click the Tickwise icon, then "Try the demo"

  THE TEST SERVER
    Address        ${apiUrl}
    API key        ${key}
    Data           ${data ? 'data/ folder (change a file, then restart)' : 'built-in sample (data/ folder on the demo branch)'}

  Everything is kept in memory and disappears when you stop. Ctrl+C to stop.
${line}
`;
}
