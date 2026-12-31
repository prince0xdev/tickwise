# Host it yourself

Tickwise has two parts to host: the website, and the API that keeps the data. Docker starts both, with their database.

> The server has the features of v0.1: accounts, keys, time, projects and machines. The screens of later versions, such as agents and goals, don't work with it yet.

## Start Tickwise

You need Docker. From the root of the repository:

```bash
docker compose up -d --build
```

Then open `http://localhost:3000` and create your account. It starts six services:

| Service | What it does |
| --- | --- |
| `web` | The website, on port 3000 |
| `api` | The API, on port 8000. It creates its tables when it starts |
| `worker` | Calculates the time, sends the emails, erases accounts. Without it, the figures don't move |
| `scheduler` | Deletes expired sessions and links every day |
| `postgres` | The data |
| `redis` | The work waiting for the worker |

Both ports only answer on the computer itself. `docker compose down` stops everything and keeps your data. With `-v`, it deletes it.

## Settings

Write them in a `.env` file at the root of the repository, then start again with `docker compose up -d`.

| Variable | What it does |
| --- | --- |
| `SITE_URL` | Address of the website, as people see it. The links in emails use it |
| `API_URL` | Address of the API, as people's computers see it |
| `POSTGRES_PASSWORD` | Password of the database, which has no port outside Docker. Choose it before the first start |
| `REGISTRATION_OPEN` | `false`: nobody can create an account any more. Do it once yours exists |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Signing in with GitHub. The callback address of your GitHub app is `SITE_URL/api/session/github/callback` |
| `MAIL_MAILER` | `smtp` to send real emails. By default they are written in the log: `docker compose logs worker` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Your email server |
| `SITE_PORT`, `API_PORT` | Ports on this computer. 3000 and 8000 by default |
| `TRUSTED_PROXIES` | `*` when only your reverse proxy can reach the API: it then sees the real address of people |
| `APP_KEY` | The key that protects the secrets in the database. By default, the API makes one and keeps it in the `api-data` volume |

## Back up

```bash
docker compose exec -T postgres pg_dump -U tickwise tickwise > tickwise.sql
docker compose exec api cat storage/app/tickwise.key
```

Keep the key with the backup, in a safe place. Without it, the secrets in the database can't be read again.

## The website alone

To run it in front of an API hosted elsewhere:

```bash
docker build -t tickwise-web .
docker run -d --name tickwise -p 127.0.0.1:3000:3000 -e TICKWISE_API_URL=https://api.example.com tickwise-web
```

The website keeps nothing itself. You can stop it, update it and start it again without losing anything.

### Its settings

| Variable | What it does |
| --- | --- |
| `TICKWISE_API_URL` | Address of the API, as seen from the website. Empty: the website shows sample data |
| `PORT` | Port the website listens on. 3000 by default |
| `TICKWISE_LIVE_DOCS` | `1`: the roadmap and the news come live from GitHub, which then sees your server's address. Off by default |
| `TICKWISE_DEMO_ACCOUNT` | Shows a demo account on the sign-in page. Never put a real account there |

They are read when the website starts, so you don't have to build it again.

## The API on Heroku

`heroku.yml` builds the API's image and starts it with its worker. Postgres also holds the queue, so you don't need Redis. First make the key, which is 32 random bytes:

```bash
openssl rand -base64 32
```

Then, from the root of the repository, with this key and your own names:

```bash
heroku create my-tickwise-api --stack container
heroku addons:create heroku-postgresql:essential-0 -a my-tickwise-api --wait
heroku config:set APP_KEY=base64:YOUR_KEY -a my-tickwise-api
heroku config:set APP_URL=https://api.example.com SITE_URL=https://tickwise.example.com -a my-tickwise-api
heroku git:remote -a my-tickwise-api
git push heroku main
heroku ps:scale web=1:basic worker=1:basic -a my-tickwise-api
```

Two dynos and the database are paid services. Each update creates the missing tables before it starts.

- Keep a copy of `APP_KEY` in a safe place. Without it, the secrets in the database can't be read again.
- Add the `MAIL_` settings above. Otherwise the emails, links included, are only written in the log.
- Give the address of the API to the website, in `TICKWISE_API_URL`.
- To check it: `pnpm check:server https://api.example.com --remote`.

## On Vercel

Import the repository and choose `apps/web` as the root directory. The rest is in `apps/web/vercel.json`. Only the `main` branch is put online. Leave `TICKWISE_API_URL` empty for a public demo with sample data, and add `TICKWISE_LIVE_DOCS=1` for a roadmap that is always current. After you change a variable, deploy again.

## Put https in front

Use https as soon as Tickwise is reachable from another computer: without it, keys and activity travel in the clear. A reverse proxy takes care of it. For example, with [Caddy](https://caddyserver.com):

```text
tickwise.example.com {
  reverse_proxy 127.0.0.1:3000
}

api.example.com {
  reverse_proxy 127.0.0.1:8000
}
```

Then put both addresses in `SITE_URL` and `API_URL`. With another proxy, pass the original `Host` header on. The website uses it to refuse requests that come from another site.

The extensions talk to the API directly. Its address must be reachable from people's computers, not only from the website.

## Update

Back up first. Then:

```bash
git pull
docker compose up -d --build
```

The API updates its tables when it starts. The [changelog](https://github.com/prince0xdev/tickwise/blob/main/CHANGELOG.md) says what changed.

## Your duties

If you change Tickwise and let other people use it over a network, the AGPL license asks you to give them your source code. You are also responsible for [the data you host](/docs/privacy).
