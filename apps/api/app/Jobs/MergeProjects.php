<?php

namespace App\Jobs;

use App\Enums\JobStatus;
use App\Models\BackgroundJob;
use App\Models\Project;
use App\Models\UserSetting;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Moves everything of a project into another one. The names the editors send follow.
 */
class MergeProjects implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [1, 5, 30];

    public int $timeout = 840;

    public bool $deleteWhenMissingModels = true;

    public function __construct(public readonly BackgroundJob $followed, public readonly string $sourceId, public readonly string $targetId) {}

    public function handle(): void
    {
        DB::transaction(function (): void {
            // The same lock as the calculation of time, then the projects in the order of the receiver.
            UserSetting::query()->whereKey($this->followed->user_id)->lockForUpdate()->first();
            $projects = Project::query()->where('user_id', $this->followed->user_id)->whereKey([$this->sourceId, $this->targetId])->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $source = $projects->get($this->sourceId);
            $target = $projects->get($this->targetId);
            if ($source === null || $target === null) {
                // Merged or erased since: nothing is left to move.
                $this->finish(JobStatus::Failed, 'One of the projects no longer exists.');

                return;
            }

            // The time doesn't change, only its project: nothing has to be calculated again.
            foreach (['heartbeats', 'durations', 'daily_summaries', 'project_aliases', 'ai_sessions', 'ai_usage_events', 'external_durations'] as $table) {
                DB::table($table)->where('project_id', $source->id)->update(['project_id' => $target->id]);
            }
            $kept = DB::table('goal_project')->where('project_id', $target->id)->pluck('goal_id');
            DB::table('goal_project')->where('project_id', $source->id)->whereNotIn('goal_id', $kept)->update(['project_id' => $target->id]);
            // Shares and invoices don't follow: sharing one project must never reveal another.

            $target->update([
                'first_seen_at' => $target->first_seen_at->min($source->first_seen_at),
                'last_seen_at' => $target->last_seen_at->max($source->last_seen_at),
            ]);
            $source->delete();
            $this->finish(JobStatus::Succeeded);
        });
    }

    public function failed(?Throwable $exception): void
    {
        $this->finish(JobStatus::Failed, 'The projects could not be merged.');
    }

    private function finish(JobStatus $status, ?string $error = null): void
    {
        $this->followed->update(['status' => $status, 'progress' => $status === JobStatus::Succeeded ? 100 : 0, 'error' => $error, 'finished_at' => now()]);
    }
}
