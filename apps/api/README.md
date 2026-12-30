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

To run it, start these three together. The time is calculated in the queue: without the second one, the figures don't move.

```bash
php artisan serve
php artisan queue:work
php artisan schedule:work
```

Then, from the root of the repository, `pnpm check:server http://localhost:8000` compares it with the contract, and `TICKWISE_API_URL=http://localhost:8000 pnpm dev` opens the website on it. The settings are explained in `.env.example`: address of the website, sign-ups, GitHub. Without an email server, the links sent by email are in `storage/logs`.

Every route of the contract is defined in `routes/api`, named after its `operationId`. Those of v0.1 are written; the others answer 501. `tests/Feature/RoutesTest.php` compares the routes with the contract.

SQLite is enough to start. MySQL 8 works too on your computer, with Laragon for example: create an empty database, then set `DB_CONNECTION=mysql` and the `DB_*` values in `.env`. A real instance uses PostgreSQL, with `DB_CONNECTION=pgsql`.

License: AGPL-3.0, like the rest of the repository.
