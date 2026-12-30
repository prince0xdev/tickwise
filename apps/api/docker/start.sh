#!/bin/sh
# Starts the API, its worker or its scheduler: they share this image.
set -eu
cd /app

# The key that protects the secrets in the database. Made once, then kept in the volume.
if [ -z "${APP_KEY:-}" ]; then
  key=storage/app/tickwise.key
  if [ ! -s "$key" ]; then
    (umask 077; php -r 'echo "base64:".base64_encode(random_bytes(32));' > "$key")
  fi
  APP_KEY=$(cat "$key")
  export APP_KEY
fi

# With the settings in cache, "docker compose exec api php artisan" sees the same ones.
php artisan config:cache --quiet
if [ "$1" = apache2-foreground ]; then
  php artisan route:cache --quiet
  php artisan migrate --force --isolated
fi

exec "$@"
