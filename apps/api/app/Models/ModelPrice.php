<?php

namespace App\Models;

use Database\Factories\ModelPriceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['model', 'input_per_million_usd', 'output_per_million_usd', 'cache_read_per_million_usd', 'cache_write_per_million_usd', 'effective_from', 'effective_to'])]
class ModelPrice extends Model
{
    /** @use HasFactory<ModelPriceFactory> */
    use HasFactory, HasUuids;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'input_per_million_usd' => 'decimal:6',
            'output_per_million_usd' => 'decimal:6',
            'cache_read_per_million_usd' => 'decimal:6',
            'cache_write_per_million_usd' => 'decimal:6',
            'effective_from' => 'date',
            'effective_to' => 'date',
        ];
    }
}
