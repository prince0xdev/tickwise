<?php

namespace App\Services;

use Carbon\CarbonImmutable;

/**
 * Whole days, both included, where the person is.
 */
readonly class Period
{
    public function __construct(public string $from, public string $to, public string $timezone) {}

    public static function today(string $timezone): self
    {
        $today = CarbonImmutable::now($timezone)->toDateString();

        return new self($today, $today, $timezone);
    }

    /** The day of an instant, in a time zone. */
    public static function dayOf(float $time, string $timezone): string
    {
        return CarbonImmutable::createFromTimestamp((int) floor($time), $timezone)->toDateString();
    }

    /** Midnight in a time zone, in Unix seconds. */
    public static function midnight(string $day, string $timezone): int
    {
        return CarbonImmutable::parse($day, $timezone)->startOfDay()->getTimestamp();
    }

    public static function addDays(string $day, int $count): string
    {
        return CarbonImmutable::parse($day, 'UTC')->addDays($count)->toDateString();
    }

    public function start(): int
    {
        return self::midnight($this->from, $this->timezone);
    }

    /** The midnight that ends the last day. */
    public function end(): int
    {
        return self::midnight(self::addDays($this->to, 1), $this->timezone);
    }

    public function length(): int
    {
        return (int) CarbonImmutable::parse($this->from, 'UTC')->diffInDays(CarbonImmutable::parse($this->to, 'UTC')) + 1;
    }

    /** As many days, just before. */
    public function previous(): self
    {
        $length = $this->length();

        return new self(self::addDays($this->from, -$length), self::addDays($this->from, -1), $this->timezone);
    }

    /**
     * @return list<string>
     */
    public function days(): array
    {
        $days = [];
        for ($day = $this->from; $day <= $this->to; $day = self::addDays($day, 1)) {
            $days[] = $day;
        }

        return $days;
    }
}
