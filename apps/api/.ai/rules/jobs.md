---
paths:
  - 'app/Jobs/**'
---

# Jobs

## Make a job safe to run twice
Set `$tries`, `$backoff` and `$timeout`, with a timeout shorter than `retry_after` in `config/queue.php`. Running the job again must give the same result.

## Work in small steps
Read and delete large tables in chunks. A single statement over years of heartbeats blocks everyone else.
