# Ajouter un agent IA

Tickwise peut mesurer un agent si celui-ci dit ce qu'il fait. Ce guide montre comment en ajouter un sans rien laisser fuiter.

## 1. Regarde ce qu'il envoie

Beaucoup d'agents savent exporter en OpenTelemetry. Cherche dans leur documentation l'adresse, les en-têtes et les options qui coupent le contenu.

Vérifie ensuite toi-même. Lance-le dans un projet jetable, avec un faux modèle si possible, et envoie son export vers un petit serveur local. Mets des mots uniques dans le prompt, le code, les noms de fichiers, la branche et l'email. Cherche-les dans tout ce qu'il a envoyé.

> Ne teste jamais avec un vrai projet. Si un de tes mots ressort, c'est exactement ce qui aurait fuité.

[La page des exports](https://github.com/prince0xdev/tickwise/blob/main/docs/agent-exports.md) garde les résultats pour chaque agent, même quand la réponse est non.

## 2. Décide s'il peut être relié

| Il doit | Pourquoi |
| --- | --- |
| Envoyer des nombres sans prompts, code, commandes ni réponses | Ils ne quittent jamais l'ordinateur |
| Ne pas nommer le dépôt ou la branche, ou permettre de le couper | Notre masquage n'atteint pas ce que l'agent envoie lui-même |
| Ne pas envoyer l'email du compte | Personne n'a donné son accord |
| Accepter notre en-tête `X-API-Key` | Sinon, le serveur ne sait pas à qui c'est |

S'il manque un point, ne le relie pas. Écris pourquoi, pour que personne n'ait à chercher de nouveau.

## 3. Choisis l'entrée

**Avec OpenTelemetry**, envoie les métriques vers `/api/v1/otlp/v1/metrics`. Laisse les traces éteintes, et les journaux aussi, sauf si tu as vérifié qu'ils n'ont aucun contenu.

**Avec un petit programme**, par exemple un hook lancé par l'agent, utilise l'API. D'abord la session :

```bash
curl -X PUT -H "X-API-Key: tw_test_demo" \
  -H "Content-Type: application/json" \
  -d '{
    "external_id": "run-42",
    "tool": "other",
    "started_at": "2026-12-30T09:00:00Z",
    "model": "my-model",
    "project": "tickwise"
  }' \
  http://localhost:8000/api/v1/ai/sessions
```

Renvoie-la avec `ended_at` quand la session finit. Les tokens vont vers `/api/v1/ai/usage/batch`, que le serveur de test ne simule pas encore.

## 4. Lis ses nombres

Ajoute un lecteur dans `packages/core/src`, à côté de `codex.ts` et `copilot.ts`. Garde un vrai export dans `packages/core/test/fixtures`, sans donnée personnelle, et teste avec lui.

Attention à ces pièges :

- **Les totaux qui montent.** Certains agents répètent leur total depuis le début. Compte seulement la différence.
- **Le même nombre deux fois**, sous un ancien nom et un nouveau.
- **Les tokens en cache**, parfois déjà compris dans les tokens d'entrée.
- **Les sous-agents**, dont le temps est déjà dans celui de l'agent principal.

## 5. Relie-le depuis les éditeurs

Le lien est écrit deux fois, en TypeScript pour VS Code et en Kotlin pour JetBrains. Les deux doivent faire la même chose :

- dire ce qui sera envoyé, et demander d'abord ;
- garder les autres réglages de la personne ;
- pouvoir tout annuler ;
- prévenir si un réglage enverrait du contenu.

## 6. Envoie ta pull request

Mets à jour cette documentation, `docs/agent-exports.md` et les tests. Dis ce que tu as vraiment essayé, et avec quelle version. [CONTRIBUTING.fr.md](https://github.com/prince0xdev/tickwise/blob/main/CONTRIBUTING.fr.md) explique le reste.
