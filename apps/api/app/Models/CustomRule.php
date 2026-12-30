<?php

namespace App\Models;

use App\Enums\RuleAction;
use App\Enums\RuleField;
use App\Enums\RuleOperator;
use Database\Factories\CustomRuleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'position', 'field', 'operator', 'value', 'action', 'target_field', 'target_value', 'enabled'])]
class CustomRule extends Model
{
    /** @use HasFactory<CustomRuleFactory> */
    use HasFactory, HasUuids;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'enabled' => true,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'field' => RuleField::class,
            'operator' => RuleOperator::class,
            'action' => RuleAction::class,
            'target_field' => RuleField::class,
            'enabled' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
