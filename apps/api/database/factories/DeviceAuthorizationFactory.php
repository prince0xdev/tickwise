<?php

namespace Database\Factories;

use App\Models\DeviceAuthorization;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<DeviceAuthorization>
 */
class DeviceAuthorizationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'device_code_hash' => hash('sha256', Str::random(40)),
            'user_code' => Str::upper(Str::random(8)),
            'client_name' => 'VS Code',
            'machine_name' => 'laptop',
            'expires_at' => now()->addMinutes(10),
        ];
    }
}
