#!/bin/sh
# The worker and the scheduler in one process, where each one costs money.
set -eu
cd /app
php artisan schedule:work &
exec php artisan queue:work --sleep=2
