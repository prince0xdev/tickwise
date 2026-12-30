# Utiliser l'API

Tout ce que montre Tickwise passe par son API. Tu peux envoyer de l'activité depuis un autre outil, ou lire tes statistiques.

> Le vrai serveur n'est pas encore écrit. Les exemples marchent avec le serveur de test, que `pnpm dev:api` démarre sur le port 8000. Il ne répond pas à toutes les routes.

## Obtenir une clé

Sur le site, ouvre Réglages, « Clés et machines », puis « Nouvelle clé ». Donne à chaque outil sa propre clé, avec seulement les permissions qu'il lui faut. La clé s'affiche une seule fois.

Le serveur de test accepte la clé `tw_test_demo`. Envoie-la dans l'en-tête `X-API-Key` :

```bash
curl -H "X-API-Key: tw_test_demo" \
  http://localhost:8000/api/v1/stats/today
```

Ne mets jamais une vraie clé dans ton code ou dans un dépôt public.

## Envoyer de l'activité

Envoie de 1 à 100 battements à la fois. `time` est en secondes Unix, et `id` est un UUID que tu crées. Si tu envoies deux fois le même, il compte une seule fois.

```bash
curl -H "X-API-Key: tw_test_demo" \
  -H "Content-Type: application/json" \
  -d "{\"heartbeats\": [{
    \"id\": \"$(uuidgen)\",
    \"time\": $(date +%s),
    \"type\": \"file\",
    \"entity\": \"src/app.ts\",
    \"project\": \"tickwise\",
    \"language\": \"TypeScript\"
  }]}" \
  http://localhost:8000/api/v1/heartbeats/batch
```

`entity` est le chemin du fichier. Masque ce qui doit rester privé avant l'envoi, et n'envoie jamais son contenu.

## Lire tes statistiques

```bash
curl -H "X-API-Key: tw_test_demo" \
  "http://localhost:8000/api/v1/stats/summary?from=2026-12-01&to=2026-12-31"
```

`human_seconds` est ton temps. `agent_seconds` additionne le temps de tous les agents, et `agent_wall_seconds` est leur temps au calendrier. `ai_cost_usd` est une estimation.

## Bon à savoir

- **Les dates** sont en UTC. `from` et `to` sont des jours entiers, tous les deux compris, dans le fuseau horaire du compte.
- **Les durées** sont en secondes entières.
- **Les listes** arrivent page par page. Renvoie `next_cursor` dans `cursor`, jusqu'à ce qu'il soit `null`.
- **Trop de requêtes ?** La réponse est un 429, et `Retry-After` dit combien de temps attendre.
- **Tu viens de WakaTime ?** Une partie de ses routes est prévue sous `/api/wakatime/v1`, pour que ses outils puissent envoyer à Tickwise.

## Quand ça se passe mal

Les erreurs ont toujours la même forme. Fie-toi à `code` : le texte peut changer, et suit la langue de la personne.

```json
{
  "type": "about:blank",
  "title": "Missing key or session.",
  "status": 401,
  "detail": "Missing key or session.",
  "code": "unauthenticated",
  "request_id": "75117021-2c16-4bbc-8694-c70235dacd7d"
}
```

## Une application pour d'autres personnes

Ne demande pas leur clé aux gens. Utilise OAuth 2.0 avec PKCE : crée ton application dans Réglages, « Développeurs », puis envoie la personne vers `/api/v1/oauth/authorize`. Elle voit ce que demande ton application, et peut le reprendre à tout moment.

[Toutes les routes](/docs/api-reference) sont listées avec leur permission et leurs champs.
