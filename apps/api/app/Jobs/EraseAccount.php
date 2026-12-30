<?php

namespace App\Jobs;

use App\Models\Heartbeat;
use App\Models\User;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class EraseAccount implements ShouldQueue
{
    use Queueable;

    public int $tries = 10;

    /** @var list<int> */
    public array $backoff = [5, 30, 120, 600];

    public int $timeout = 840;

    public function __construct(public readonly string $userId) {}

    public function handle(): void
    {
        // In small steps: years of heartbeats in one statement would block the others.
        do {
            $deleted = Heartbeat::query()->where('user_id', $this->userId)->limit(5000)->delete();
        } while ($deleted > 0);

        User::query()->whereKey($this->userId)->delete();
    }
}
