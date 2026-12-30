<?php

namespace Database\Factories;

use App\Enums\AssistantProviderName;
use App\Models\AssistantProvider;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AssistantProvider>
 */
class AssistantProviderFactory extends Factory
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
            'provider' => AssistantProviderName::Compatible,
            'model' => 'local-model',
            'base_url' => 'http://localhost:11434/v1',
        ];
    }
}
