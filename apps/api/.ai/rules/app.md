---
paths:
  - 'app/**'
---

# App

## Refuse with ApiException
Throw `ApiException` with a stable code and a text in `__()`, whose French goes in `lang/fr.json`. Don't use `abort()` or build an error answer by hand.
