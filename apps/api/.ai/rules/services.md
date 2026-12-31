---
paths:
  - 'app/Services/**'
---

# Services

## Business logic lives in services
Put business logic in a plain service class in `app/Services`, one per subject. Use an Action in `app/Actions` only for a single operation called from several places. Don't add repositories: services query Eloquent directly.

## Call other servers carefully
Give every HTTP call `connectTimeout()`, `timeout()` and `throw()`. Retry only a `GET`, and only after a connection failure or a 5xx. Fake the server in tests, with `Http::preventStrayRequests()`.

## Lock rows in the same order
Inside a transaction, lock several rows ordered by `id`. Create shared names before the transaction. On PostgreSQL, lock a project with `for no key update`, so the calculation of time can refer to it.
