# Tickwise

Le temps de code et le travail des agents IA, sur une seule règle. Open source et auto-hébergeable.

> Projet en construction. Tickwise est un nom de travail.

## Structure

| Dossier | Contenu | État |
| --- | --- | --- |
| `packages/core` | Calcul du temps, masquage, client API | Testé |
| `packages/contract` | Contrat OpenAPI 3.1 | Validé |
| `apps/web` | Site Next.js et HeroUI v3 | Écrans faits, en démonstration |
| `apps/vscode` | Extension VS Code | Faite, testée contre le serveur de test |
| `tools` | Serveur de test qui suit le contrat | Testé |
| `apps/api` | API Laravel | À coder |

## Démarrer

Il faut Node.js 22 et pnpm 10.

```bash
pnpm install
pnpm dev      # le site, avec des données d'exemple
pnpm test     # tous les tests
```

Le détail est dans [docs/etat.md](docs/etat.md).
