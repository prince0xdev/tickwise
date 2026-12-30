# Host it yourself

Tickwise has two parts to host: the website, and the API that keeps the data. The website is ready. The API is still being written.

> You can't host a complete Tickwise yet. What follows runs the website, to prepare your server or to work on your own API.

## Run the website

From the root of the repository:

```bash
docker build -t tickwise-web .
docker run -d --name tickwise -p 127.0.0.1:3000:3000 \
  -e TICKWISE_API_URL=https://api.example.com \
  tickwise-web
```

The website keeps nothing itself. You can stop it, update it and start it again without losing anything.

## Settings

| Variable | What it does |
| --- | --- |
| `TICKWISE_API_URL` | Address of the API, as seen from the website. Empty: the website shows sample data |
| `PORT` | Port the website listens on. 3000 by default |
| `TICKWISE_LIVE_DOCS` | `1`: the roadmap and the news come live from GitHub, which then sees your server's address. Off by default |
| `TICKWISE_DEMO_ACCOUNT` | Shows a demo account on the sign-in page. Never put a real account there |

They are read when the website starts, so you don't have to build it again.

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

With another proxy, pass the original `Host` header on. The website uses it to refuse requests that come from another site.

The extensions talk to the API directly. Its address must be reachable from people's computers, not only from the website.

## Update

```bash
git pull
docker build -t tickwise-web .
docker rm -f tickwise
```

Then start it again with the same `docker run` command. The [changelog](https://github.com/prince0xdev/tickwise/blob/main/CHANGELOG.md) says what changed.

## Your duties

If you change Tickwise and let other people use it over a network, the AGPL license asks you to give them your source code. You are also responsible for [the data you host](/docs/privacy).
