# The website, the API and, for trying Tickwise out, the test server.
#   docker build -t tickwise-web .                          the website
#   docker build -t tickwise-api --target api .             the API, its worker and its scheduler
#   docker build -t tickwise-test-api --target test-api .   the test server
ARG NODE_IMAGE=node:22-slim
ARG PHP_IMAGE=php:8.5-apache

FROM ${PHP_IMAGE} AS php
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev unzip \
  && docker-php-ext-install pcntl pdo_pgsql && pecl install redis && docker-php-ext-enable redis \
  && a2enmod rewrite && rm -rf /var/lib/apt/lists/* /tmp/pear
WORKDIR /app

FROM php AS api-build
ENV COMPOSER_ALLOW_SUPERUSER=1
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY apps/api/composer.json apps/api/composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction --no-progress
COPY apps/api ./
# Windows may have changed the line endings.
RUN sed -i 's/\r$//' docker/* && composer dump-autoload --no-dev --optimize --no-scripts && php artisan package:discover && rm /usr/bin/composer

# The API by default. The worker and the scheduler give another command.
# Some hosts, such as Heroku, choose the port and run it as an unknown user.
FROM php AS api
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr PORT=8000 APACHE_WORKERS=40
COPY --from=api-build /app ./
COPY LICENSE ./
RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" && cp docker/php.ini "$PHP_INI_DIR/conf.d/tickwise.ini" \
  && cp docker/apache.conf /etc/apache2/sites-enabled/000-default.conf && echo 'Listen ${PORT}' > /etc/apache2/ports.conf \
  && chown -R www-data:www-data storage bootstrap/cache && chmod -R a+rwX storage bootstrap/cache
USER www-data
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=3 CMD curl -fsS -o /dev/null "http://127.0.0.1:$PORT/api/v1/health"
ENTRYPOINT ["sh", "/app/docker/start.sh"]
CMD ["apache2-foreground"]

FROM ${NODE_IMAGE} AS build
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /tickwise
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
RUN pnpm install --frozen-lockfile --filter "@tickwise/web..."
COPY packages/core packages/core
COPY apps/web apps/web
# The documentation shows them.
COPY ROADMAP.md ROADMAP.fr.md CHANGELOG.md ./
RUN TICKWISE_STANDALONE=1 pnpm --filter @tickwise/web build

# Keeps everything in memory. For trying Tickwise, never for real data.
FROM ${NODE_IMAGE} AS test-api
ENV HOST=0.0.0.0 PORT=8000
WORKDIR /tickwise
COPY . .
USER node
EXPOSE 8000
CMD ["sh", "-c", "if [ -d data ]; then exec node tools/mock-api.mjs --data data; else exec node tools/mock-api.mjs; fi"]

FROM ${NODE_IMAGE} AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /tickwise
COPY --from=build --chown=node:node /tickwise/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /tickwise/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /tickwise/apps/web/public apps/web/public
COPY LICENSE ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/sign-in`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
