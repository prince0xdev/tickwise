# L'héberger toi-même

Tickwise a deux parties à héberger : le site, et l'API qui garde les données. Le site est prêt. L'API est encore en cours d'écriture.

> Tu ne peux pas encore héberger un Tickwise complet. Ce qui suit fait tourner le site, pour préparer ton serveur ou travailler sur ta propre API.

## Lancer le site

Depuis la racine du dépôt :

```bash
docker build -t tickwise-web .
docker run -d --name tickwise -p 127.0.0.1:3000:3000 \
  -e TICKWISE_API_URL=https://api.example.com \
  tickwise-web
```

Le site ne garde rien lui-même. Tu peux l'arrêter, le mettre à jour et le relancer sans rien perdre.

## Réglages

| Variable | Ce qu'elle fait |
| --- | --- |
| `TICKWISE_API_URL` | Adresse de l'API, vue depuis le site. Vide : le site montre des données d'exemple |
| `PORT` | Port sur lequel le site écoute. 3000 par défaut |
| `TICKWISE_LIVE_DOCS` | `1` : la feuille de route et les nouveautés viennent en direct de GitHub, qui voit alors l'adresse de ton serveur. Coupé par défaut |
| `TICKWISE_DEMO_ACCOUNT` | Affiche un compte de démo sur la page de connexion. N'y mets jamais un vrai compte |

Elles sont lues au démarrage du site : pas besoin de le reconstruire.

## Sur Vercel

Importe le dépôt et choisis `apps/web` comme dossier racine. Le reste est dans `apps/web/vercel.json`. Seule la branche `main` est mise en ligne. Laisse `TICKWISE_API_URL` vide pour une démo publique avec des données d'exemple, et ajoute `TICKWISE_LIVE_DOCS=1` pour une feuille de route toujours à jour. Après avoir changé une variable, redéploie.

## Mets https devant

Utilise https dès que Tickwise est accessible depuis un autre ordinateur : sans lui, les clés et l'activité circulent en clair. Un reverse proxy s'en occupe. Par exemple, avec [Caddy](https://caddyserver.com) :

```text
tickwise.example.com {
  reverse_proxy 127.0.0.1:3000
}

api.example.com {
  reverse_proxy 127.0.0.1:8000
}
```

Avec un autre proxy, transmets l'en-tête `Host` d'origine. Le site s'en sert pour refuser les requêtes qui viennent d'un autre site.

Les extensions parlent directement à l'API. Son adresse doit être accessible depuis les ordinateurs des personnes, pas seulement depuis le site.

## Mettre à jour

```bash
git pull
docker build -t tickwise-web .
docker rm -f tickwise
```

Relance-le ensuite avec la même commande `docker run`. Le [journal des changements](https://github.com/prince0xdev/tickwise/blob/main/CHANGELOG.md) dit ce qui a changé.

## Tes devoirs

Si tu modifies Tickwise et que tu laisses d'autres personnes l'utiliser à travers un réseau, la licence AGPL te demande de leur donner ton code source. Tu es aussi responsable [des données que tu héberges](/docs/privacy).
