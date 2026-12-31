---
paths:
  - 'app/Notifications/**'
---

# Notifications

## Queue emails, and try again
Implement `ShouldQueue` and set `$tries` and `$backoff`: by default the worker tries only once. Add `ShouldBeEncrypted` when the message holds a token.
