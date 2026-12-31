---
paths:
  - 'tests/**'
---

# Tests

## Write tests with it()
Name the behaviour in English: `it('refuses a wrong password')`. Create records with factories, and use the helpers of `tests/Pest.php`: `sessionOf()`, `keyOf()`, `beat()`.

## Test through the route
Test an endpoint with a real request and a real database. Fake only the outside: `Http`, `Notification`, `Queue`.
