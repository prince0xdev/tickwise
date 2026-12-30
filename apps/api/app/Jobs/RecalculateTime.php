<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\TimeCalculator;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RecalculateTime implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [1, 5, 30];

    /** Shorter than retry_after in config/queue.php. */
    public int $timeout = 840;

    /** The account may be erased in the meantime. */
    public bool $deleteWhenMissingModels = true;

    /**
     * @param  list<array{float, float}>|null  $spans  The instants that changed, or everything
     */
    public function __construct(public readonly User $user, public readonly ?array $spans = null) {}

    public function handle(TimeCalculator $calculator): void
    {
        $calculator->recalculate($this->user, $this->spans);
    }
}
