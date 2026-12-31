#!/bin/sh
# Starts the API, its worker or its scheduler: they share this image.
set -eu
cd /app

# Heroku: a small dyno, a database with 20 connections, no Redis, and nothing but its router can reach the API.
if [ -n "${DYNO:-}" ]; then
  export DB_CONNECTION="${DB_CONNECTION:-pgsql}" QUEUE_CONNECTION="${QUEUE_CONNECTION:-database}" CACHE_STORE="${CACHE_STORE:-database}"
  export TRUSTED_PROXIES="${TRUSTED_PROXIES:-*}" APACHE_WORKERS="${APACHE_WORKERS:-8}"
fi
export APACHE_WORKERS="${APACHE_WORKERS:-40}"

# The key that protects the secrets in the database. Made once, then kept in the volume.
if [ -z "${APP_KEY:-}" ]; then
  if [ -n "${DYNO:-}" ]; then
    echo "Set APP_KEY: Heroku keeps no file, so a key made here would be lost." >&2
    exit 1
  fi
  key=storage/app/tickwise.key
  if [ ! -s "$key" ]; then
    (umask 077; php -r 'echo "base64:".base64_encode(random_bytes(32));' > "$key")
  fi
  APP_KEY=$(cat "$key")
  export APP_KEY
fi

# With the settings in cache, "docker compose exec api php artisan" sees the same ones.
php artisan config:cache --quiet
case "$*" in *apache2-foreground*)
  php artisan route:cache --quiet
  # Heroku does it once, before it starts the new version.
  [ -n "${DYNO:-}" ] || php artisan migrate --force --isolated
esac

exec "$@"
