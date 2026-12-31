---
paths:
  - 'app/**'
---

# App

## Refuse with ApiException
Throw `ApiException` with a stable code and a text in `__()`, whose French goes in `lang/fr.json`. Don't use `abort()` or build an error answer by hand.

## Follow the Laravel best practices
Read the `laravel-best-practices` skill for the subject you change. When a rule of `.ai/rules` says otherwise, the rule wins.

## Load relations before a loop
Load what a list needs with `with()`. Lazy loading in a loop throws outside production: fix the query, never turn the guard off.
