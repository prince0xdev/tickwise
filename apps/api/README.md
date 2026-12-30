# Tickwise API

Laravel. It holds the business rules and authentication, and follows the [contract](../../packages/contract/openapi.yaml). The order of the work is in the [roadmap](../../ROADMAP.md).

You need PHP 8.4 or later and Composer.

```bash
composer install
php -r "copy('.env.example', '.env');"
php artisan key:generate
php artisan migrate
php artisan test
```

SQLite is enough to start. A real instance uses PostgreSQL: set `DB_CONNECTION=pgsql` and the `DB_*` values in `.env`.

License: AGPL-3.0, like the rest of the repository.
