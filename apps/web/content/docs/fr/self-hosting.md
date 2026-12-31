# L'héberger toi-même

Tickwise a deux parties à héberger : le site, et l'API qui garde les données. Docker lance les deux, avec leur base de données.

> Le serveur a les fonctions de la v0.1 : comptes, clés, temps, projets et machines. Les écrans des versions suivantes, comme les agents et les objectifs, ne marchent pas encore avec lui.

## Lancer Tickwise

Il te faut Docker. Depuis la racine du dépôt :

```bash
docker compose up -d --build
```

Ouvre ensuite `http://localhost:3000` et crée ton compte. Six services démarrent :

| Service | Ce qu'il fait |
| --- | --- |
| `web` | Le site, sur le port 3000 |
| `api` | L'API, sur le port 8000. Elle crée ses tables au démarrage |
| `worker` | Calcule le temps, envoie les emails, efface les comptes. Sans lui, les chiffres ne bougent pas |
| `scheduler` | Supprime chaque jour les sessions et les liens expirés |
| `postgres` | Les données |
| `redis` | Le travail qui attend le worker |

Les deux ports ne répondent que sur l'ordinateur lui-même. `docker compose down` arrête tout et garde tes données. Avec `-v`, il les supprime.

## Réglages

Écris-les dans un fichier `.env` à la racine du dépôt, puis relance avec `docker compose up -d`.

| Variable | Ce qu'elle fait |
| --- | --- |
| `SITE_URL` | Adresse du site, telle que les gens la voient. Les liens des emails l'utilisent |
| `API_URL` | Adresse de l'API, telle que les ordinateurs des gens la voient |
| `POSTGRES_PASSWORD` | Mot de passe de la base, qui n'a pas de port hors de Docker. Choisis-le avant le premier démarrage |
| `REGISTRATION_OPEN` | `false` : plus personne ne peut créer de compte. Fais-le une fois le tien créé |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | La connexion avec GitHub. L'adresse de retour de ton app GitHub est `SITE_URL/api/session/github/callback` |
| `MAIL_MAILER` | `smtp` pour envoyer de vrais emails. Par défaut, ils sont écrits dans le journal : `docker compose logs worker` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Ton serveur d'emails |
| `SITE_PORT`, `API_PORT` | Ports sur cet ordinateur. 3000 et 8000 par défaut |
| `TRUSTED_PROXIES` | `*` quand seul ton reverse proxy peut joindre l'API : elle voit alors la vraie adresse des gens |
| `APP_KEY` | La clé qui protège les secrets de la base. Par défaut, l'API en crée une et la garde dans le volume `api-data` |

## Sauvegarder

```bash
docker compose exec -T postgres pg_dump -U tickwise tickwise > tickwise.sql
docker compose exec api cat storage/app/tickwise.key
```

Garde la clé avec la sauvegarde, dans un endroit sûr. Sans elle, les secrets de la base ne peuvent plus être lus.

## Le site seul

Pour le lancer devant une API hébergée ailleurs :

```bash
docker build -t tickwise-web .
docker run -d --name tickwise -p 127.0.0.1:3000:3000 -e TICKWISE_API_URL=https://api.example.com tickwise-web
```

Le site ne garde rien lui-même. Tu peux l'arrêter, le mettre à jour et le relancer sans rien perdre.

### Ses réglages

| Variable | Ce qu'elle fait |
| --- | --- |
| `TICKWISE_API_URL` | Adresse de l'API, vue depuis le site. Vide : le site montre des données d'exemple |
| `PORT` | Port sur lequel le site écoute. 3000 par défaut |
| `TICKWISE_LIVE_DOCS` | `1` : la feuille de route et les nouveautés viennent en direct de GitHub, qui voit alors l'adresse de ton serveur. Coupé par défaut |
| `TICKWISE_DEMO_ACCOUNT` | Affiche un compte de démo sur la page de connexion. N'y mets jamais un vrai compte |

Elles sont lues au démarrage du site : pas besoin de le reconstruire.

## L'API sur Heroku

`heroku.yml` construit l'image de l'API et la lance avec son worker. Postgres garde aussi la file d'attente : tu n'as pas besoin de Redis. Crée d'abord la clé, qui fait 32 octets au hasard :

```bash
openssl rand -base64 32
```

Ensuite, depuis la racine du dépôt, avec cette clé et tes propres noms :

```bash
heroku create my-tickwise-api --stack container
heroku addons:create heroku-postgresql:essential-0 -a my-tickwise-api --wait
heroku config:set APP_KEY=base64:YOUR_KEY -a my-tickwise-api
heroku config:set APP_URL=https://api.example.com SITE_URL=https://tickwise.example.com -a my-tickwise-api
heroku git:remote -a my-tickwise-api
git push heroku main
heroku ps:scale web=1:basic worker=1:basic -a my-tickwise-api
```

Les deux dynos et la base sont payants. Chaque mise à jour crée les tables manquantes avant de démarrer.

- Garde une copie de `APP_KEY` dans un endroit sûr. Sans elle, les secrets de la base ne peuvent plus être lus.
- Ajoute les réglages `MAIL_` ci-dessus. Sinon les emails, liens compris, sont seulement écrits dans le journal.
- Donne l'adresse de l'API au site, dans `TICKWISE_API_URL`.
- Pour vérifier : `pnpm check:server https://api.example.com --remote`.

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

Écris ensuite les deux adresses dans `SITE_URL` et `API_URL`. Avec un autre proxy, transmets l'en-tête `Host` d'origine. Le site s'en sert pour refuser les requêtes qui viennent d'un autre site.

Les extensions parlent directement à l'API. Son adresse doit être accessible depuis les ordinateurs des personnes, pas seulement depuis le site.

## Mettre à jour

Sauvegarde d'abord. Ensuite :

```bash
git pull
docker compose up -d --build
```

L'API met ses tables à jour au démarrage. Le [journal des changements](https://github.com/prince0xdev/tickwise/blob/main/CHANGELOG.md) dit ce qui a changé.

## Tes devoirs

Si tu modifies Tickwise et que tu laisses d'autres personnes l'utiliser à travers un réseau, la licence AGPL te demande de leur donner ton code source. Tu es aussi responsable [des données que tu héberges](/docs/privacy).
