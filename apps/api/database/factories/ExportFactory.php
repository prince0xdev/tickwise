<?php

namespace Database\Factories;

use App\Enums\ExportFormat;
use App\Enums\ExportScope;
use App\Models\Export;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Export>
 */
class ExportFactory extends Factory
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
            'format' => ExportFormat::Json,
            'scope' => ExportScope::Heartbeats,
        ];
    }
}
