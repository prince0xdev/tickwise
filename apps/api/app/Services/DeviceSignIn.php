<?php

namespace App\Services;

use App\Enums\ApiScope;
use App\Enums\DeviceStatus;
use App\Exceptions\ApiException;
use App\Models\ApiKey;
use App\Models\DeviceAuthorization;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Connects an editor: it shows a code, the person approves it on the website, the editor receives a key.
 */
class DeviceSignIn
{
    public const LASTS = 600;

    public const INTERVAL = 5;

    /** What an editor needs, as in packages/core. */
    private const SCOPES = [
        ApiScope::HeartbeatsWrite, ApiScope::StatsRead, ApiScope::GoalsRead, ApiScope::GoalsWrite,
        ApiScope::AiRead, ApiScope::AiWrite, ApiScope::ProjectsRead, ApiScope::AccountRead,
    ];

    /**
     * @return array{string, DeviceAuthorization}
     */
    public function start(string $clientName, string $machineName): array
    {
        $code = Str::random(48);
        $device = DeviceAuthorization::query()->create([
            'device_code_hash' => hash('sha256', $code),
            'user_code' => $this->userCode(),
            'client_name' => $clientName,
            'machine_name' => $machineName,
            'expires_at' => now()->addSeconds(self::LASTS),
        ]);

        return [$code, $device];
    }

    public function answer(User $user, string $userCode, bool $approve): void
    {
        // One statement: two answers at once can't both win.
        $changed = DeviceAuthorization::query()
            ->where('user_code', Str::upper($userCode))
            ->where('status', DeviceStatus::Pending)
            ->where('expires_at', '>', now())
            ->update(['status' => $approve ? DeviceStatus::Approved : DeviceStatus::Denied, 'user_id' => $user->id]);
        if ($changed === 0) {
            throw ApiException::invalid(__('This code is unknown or has expired.'));
        }
    }

    /**
     * @return array{ApiKey, string}
     */
    public function finish(string $code): array
    {
        return DB::transaction(function () use ($code): array {
            $device = DeviceAuthorization::query()->with('user')->where('device_code_hash', hash('sha256', $code))->lockForUpdate()->first();
            if ($device === null) {
                throw ApiException::notFound();
            }
            if ($device->expires_at->isPast()) {
                throw ApiException::invalid(__('This code is unknown or has expired.'), 'device_expired');
            }
            if ($device->status === DeviceStatus::Denied) {
                throw ApiException::invalid(__('The request was refused.'), 'device_denied');
            }
            if ($device->status === DeviceStatus::Pending) {
                throw new ApiException(428, 'authorization_pending', __('Waiting for your approval on the website.'));
            }
            // The code gives a single key.
            $device->delete();

            return ApiKey::issue($device->user, Str::limit("{$device->client_name}, {$device->machine_name}", 255, ''), self::SCOPES);
        });
    }

    /**
     * Four letters without vowels, so no word appears, then four digits.
     */
    private function userCode(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 4; $i++) {
                $code .= 'BCDFGHJKLMNPQRSTVWXZ'[random_int(0, 19)];
            }
            $code .= '-'.str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT);
        } while (DeviceAuthorization::query()->where('user_code', $code)->exists());

        return $code;
    }
}
