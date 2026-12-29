/** Adresse que la commande « Tickwise : Essayer la démo » de l'extension utilise. */
const EXTENSION_API = 'http://127.0.0.1:8000';

/** Tout ce qu'il faut pour essayer Tickwise, affiché par `pnpm demo`. */
export function demoGuide({ siteUrl, apiUrl, account, key, data }) {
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

  LE SERVEUR DE TEST
    Adresse        ${apiUrl}
    Clé API        ${key}
    Données        ${data ? 'dossier data/ (change un fichier, puis relance)' : 'exemple intégré (dossier data/ sur la branche demo)'}

  Tout est gardé en mémoire et disparaît à l'arrêt. Ctrl+C pour arrêter.
${line}
`;
}
