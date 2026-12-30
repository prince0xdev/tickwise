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

Every route of the contract is defined in `routes/api`, named after its `operationId`. One that is not written yet answers 501. `tests/Feature/RoutesTest.php` compares the routes with the contract.

SQLite is enough to start. MySQL 8 works too on your computer, with Laragon for example: create an empty database, then set `DB_CONNECTION=mysql` and the `DB_*` values in `.env`. A real instance uses PostgreSQL, with `DB_CONNECTION=pgsql`.

License: AGPL-3.0, like the rest of the repository.
