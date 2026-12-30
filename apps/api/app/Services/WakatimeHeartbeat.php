<?php

namespace App\Services;

use App\Enums\Category;
use App\Enums\HeartbeatType;

/**
 * What the tools of WakaTime send and expect, as in packages/core/src/wakatime.ts and tools/mock-wakatime.mjs.
 */
class WakatimeHeartbeat
{
    private const EDITORS = [
        'vscode' => 'VS Code', 'cursor' => 'Cursor', 'windsurf' => 'Windsurf', 'vim' => 'Vim', 'neovim' => 'Neovim', 'emacs' => 'Emacs',
        'sublime' => 'Sublime Text', 'xcode' => 'Xcode', 'zed' => 'Zed', 'visualstudio' => 'Visual Studio', 'intellijidea' => 'IntelliJ IDEA',
        'phpstorm' => 'PhpStorm', 'webstorm' => 'WebStorm', 'pycharm' => 'PyCharm', 'goland' => 'GoLand', 'rubymine' => 'RubyMine',
        'clion' => 'CLion', 'rider' => 'Rider', 'androidstudio' => 'Android Studio',
    ];

    /**
     * One of their heartbeats, in our words. Only what we know is read: dependencies, for example, are never kept.
     *
     * @return array<string, mixed>|null
     */
    public function read(mixed $raw, ?string $machine = null): ?array
    {
        $beat = is_array($raw) ? $raw : [];
        $time = $beat['time'] ?? null;
        $entity = $this->words($beat['entity'] ?? null, 2048);
        if ($entity === null || ! (is_int($time) || is_float($time))) {
            return null;
        }
        // A page's address says more than we ask for: only its site is kept.
        $theirType = $beat['type'] ?? 'file';
        $isSite = in_array($theirType, ['url', 'domain'], true);
        if ($isSite) {
            if (! preg_match('~^(?:[a-z]+://)?(?:[^/?#@]*@)?([^/?#:]+)~i', $entity, $match)) {
                return null;
            }
            $entity = $match[1];
        }
        $type = match (true) {
            $isSite => HeartbeatType::Domain,
            $theirType === 'file' => HeartbeatType::File,
            default => HeartbeatType::App,
        };

        return [
            'id' => $this->identifier($time, $entity, $type->value),
            'entity' => $entity,
            'type' => $type->value,
            'time' => $time,
            'category' => $this->category($beat['category'] ?? 'coding')->value,
            'project' => $this->words($beat['project'] ?? null),
            'branch' => $this->words($beat['branch'] ?? null),
            'language' => $this->words($beat['language'] ?? null),
            'editor' => $this->editor($beat['user_agent'] ?? null) ?? $this->words($beat['editor'] ?? null),
            'machine' => $this->words($beat['machine'] ?? null) ?? $this->words($machine),
            'is_write' => ($beat['is_write'] ?? null) === true,
            'lines' => $this->whole($beat['lines'] ?? null),
            'line_number' => $this->whole($beat['lineno'] ?? null),
            'cursor_position' => $this->whole($beat['cursorpos'] ?? null),
            // Only when the tool says so itself. Otherwise the origin stays unknown.
            'human_lines_changed' => $this->whole($beat['human_line_changes'] ?? null),
            'ai_lines_changed' => $this->whole($beat['ai_line_changes'] ?? null),
        ];
    }

    /**
     * A length of time as their tools read it. Always in English: it is a format, not a text of ours.
     *
     * @return array{total_seconds: int, text: string, digital: string, decimal: string, hours: int, minutes: int}
     */
    public function time(int $seconds): array
    {
        $hours = intdiv($seconds, 3600);
        $minutes = intdiv($seconds % 3600, 60);
        $count = fn (int $value, string $unit) => "{$value} {$unit}".($value === 1 ? '' : 's');
        $text = implode(' ', array_filter([$hours > 0 ? $count($hours, 'hr') : null, $minutes > 0 ? $count($minutes, 'min') : null]));

        return [
            'total_seconds' => $seconds,
            'text' => $text !== '' ? $text : $count($seconds, 'sec'),
            'digital' => sprintf('%d:%02d', $hours, $minutes),
            'decimal' => number_format(intdiv($seconds, 36) / 100, 2, '.', ''),
            'hours' => $hours,
            'minutes' => $minutes,
        ];
    }

    /**
     * They send no identifier. It comes from the content, so the same heartbeat, sent or imported again, counts once.
     */
    private function identifier(int|float $time, string $entity, string $type): string
    {
        $hash = hash('sha256', json_encode($time)."|{$entity}|{$type}");

        return implode('-', [substr($hash, 0, 8), substr($hash, 8, 4), '5'.substr($hash, 13, 3), '8'.substr($hash, 17, 3), substr($hash, 20, 12)]);
    }

    /**
     * "wakatime/1.139 (linux-6.8-x86_64) go1.27 vim/9.1 vim-wakatime/11.0" gives "Vim".
     */
    private function editor(mixed $agent): ?string
    {
        if (! is_string($agent) || ! preg_match('/\) \S+ (.+)$/', $agent, $match)) {
            return null;
        }
        $own = array_find(explode(' ', $match[1]), fn (string $part) => preg_match('~-wakatime/~i', $part) !== 1);
        $name = $own !== null ? explode('/', $own)[0] : explode('-wakatime/', $match[1])[0];

        return $name === '' || strtolower($name) === 'unknown' ? null : self::EDITORS[strtolower($name)] ?? $name;
    }

    private function category(mixed $theirs): Category
    {
        return is_string($theirs) ? Category::tryFrom(str_replace(' ', '_', $theirs)) ?? Category::Other : Category::Other;
    }

    private function words(mixed $value, int $limit = 255): ?string
    {
        return is_string($value) && $value !== '' ? mb_substr($value, 0, $limit) : null;
    }

    private function whole(mixed $value): ?int
    {
        return (is_int($value) || is_float($value)) && abs($value) < 4294967295 ? (int) abs(round($value)) : null;
    }
}
