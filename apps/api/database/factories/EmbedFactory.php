<?php

namespace Database\Factories;

use App\Enums\EmbedKind;
use App\Enums\EmbedRange;
use App\Models\Embed;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Embed>
 */
class EmbedFactory extends Factory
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
            'kind' => EmbedKind::Badge,
            'range' => EmbedRange::Last7Days,
            'token' => Str::random(40),
        ];
    }
}
