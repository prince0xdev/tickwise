---
paths:
  - 'app/Models/**'
---

# Models

## Protect secrets
Store a hash of what only has to be recognized, such as a key, a session or a link. Use the `encrypted` cast for what must be read again. List both in `#[Hidden]`.

## Declare what can be filled
List the columns in `#[Fillable]`, never leave a model unguarded. Set sensitive columns with `forceFill()` in a service.
