---
paths:
  - 'app/Services/**'
---

# Services

## Business logic lives in services
Put business logic in a plain service class in `app/Services`, one per subject. Use an Action in `app/Actions` only for a single operation called from several places. Don't add repositories: services query Eloquent directly.
