<?php

namespace App\Models;

use Database\Factories\AiBudgetFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['team_id', 'monthly_limit_usd', 'alert_thresholds', 'alerted_month', 'alerted_threshold'])]
class AiBudget extends Model
{
    /** @use HasFactory<AiBudgetFactory> */
    use HasFactory;

    protected $primaryKey = 'team_id';

    protected $keyType = 'string';

    public $incrementing = false;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'alert_thresholds' => '[80,100]',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'monthly_limit_usd' => 'decimal:2',
            'alert_thresholds' => 'array',
            'alerted_month' => 'date',
            'alerted_threshold' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }
}
