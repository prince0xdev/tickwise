---
paths:
  - 'app/Http/Requests/**'
---

# Requests

## Reuse the period and page requests
A route with `from` and `to` extends `PeriodRequest`. A route with `cursor` and `limit` extends `ListRequest` or `PeriodListRequest`, or uses the `ReadsPage` trait. Write rules as arrays.
