---
paths:
  - 'database/migrations/**'
---

# Migrations

## Store enums as strings
Store an enum in a `string` column and cast it to its PHP enum in the model. Don't use a database `enum()` column.

## Never edit a merged migration
Add a new migration instead, with a `down()` that really undoes it. Index the columns the queries filter and sort on.
