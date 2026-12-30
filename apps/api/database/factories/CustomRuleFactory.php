<?php

namespace Database\Factories;

use App\Enums\RuleAction;
use App\Enums\RuleField;
use App\Enums\RuleOperator;
use App\Models\CustomRule;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CustomRule>
 */
class CustomRuleFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'position' => 1,
            'field' => RuleField::Entity,
            'operator' => RuleOperator::Contains,
            'value' => 'vendor/',
            'action' => RuleAction::Exclude,
        ];
    }
}
