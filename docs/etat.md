# État du projet

Mis à jour le 29 décembre 2026.

## Fait

- **`packages/core`** : calcul du temps, masquage, client API, données de démo. Testé.
- **Contrat API** : `openapi.yaml`, 170 routes. Aucune n'est codée côté serveur.
- **`apps/web`** : tous les écrans de `interface.md`, la page d'accueil en 3D, la connexion et l'approbation d'un appareil. Vérifié sur ordinateur et mobile, et contre le serveur de test.
- **`tools/mock-api.mjs`** : serveur de test qui suit le contrat, avec pannes simulées. `pnpm dev:api` le lance.
- **`apps/vscode`** : extension complète. Collecte, file durable, envoi, masquage, connexion par code ou par clé, barre d'état, six widgets, onglet complet, liaison de Claude Code.

L'extension a été installée depuis son paquet dans code-server 4.151 (VS Code 1.151) et testée contre le serveur de test. Elle n'a **pas** été essayée dans VS Code de bureau, ni sous Windows et macOS, ni avec de vraies données de Claude Code.

## Essayer

```bash
pnpm install
pnpm dev                 # le site avec les données de démonstration
pnpm dev:api             # le serveur de test, port 8000
pnpm package:vscode      # crée apps/vscode/dist/tickwise.vsix
```

Pour brancher le site sur le serveur de test : `TICKWISE_API_URL=http://127.0.0.1:8000 pnpm dev`. Le compte et la clé s'affichent au lancement de `pnpm dev:api`.

## À faire ensuite, dans l'ordre

1. Coder l'API Laravel v0.1, soit 45 routes. Rien n'enregistre encore de vraies données.
2. Recevoir et vérifier l'export OpenTelemetry réel de Claude Code. Les noms des mesures viennent de sa documentation.
3. Essayer l'extension dans VS Code de bureau sous Windows, macOS et Linux.
4. Traduire l'interface en anglais, prévu dès la v0.1 par le cahier des charges.
5. Ajouter un fichier `LICENSE` une fois la licence choisie : le paquet de l'extension est créé sans.

## Bon à savoir

- L'extension attend les réglages de masquage du compte avant tout envoi. Une clé collée doit donc avoir la portée `account:read`.
- Elle n'attribue jamais une ligne à l'IA. Un collage, une réécriture par un agent ou une mise en forme comptent comme « inconnu ».
- Relier Claude Code écrit la clé Tickwise en clair dans son fichier de réglages, avec des droits limités à l'utilisateur. L'extension le dit avant.

## Décisions ouvertes

- Nom définitif, licence (proposition : AGPL-3.0 pour l'API et le web, MIT pour l'extension et les paquets), nom de l'éditeur sur le Marketplace, instance publique ou non, hébergement du web (Heroku ou Vercel).
- Heroku est en maintenance, sans nouvelles fonctions, depuis février 2026. Garder des images Docker standard.
- Logo : les fichiers de `docs/brand/*.svg` font foi. Les images de `docs/brand/images` montrent une variante au bloc bleu trop large.
