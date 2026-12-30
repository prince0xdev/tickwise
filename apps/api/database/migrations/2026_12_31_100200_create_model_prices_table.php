<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // A new price is a new row: the cost of the past never changes.
        Schema::create('model_prices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('model');
            $table->decimal('input_per_million_usd', 12, 6);
            $table->decimal('output_per_million_usd', 12, 6);
            $table->decimal('cache_read_per_million_usd', 12, 6)->nullable();
            $table->decimal('cache_write_per_million_usd', 12, 6)->nullable();
            $table->date('effective_from');
            $table->date('effective_to')->nullable();
            $table->timestamps();

            $table->unique(['model', 'effective_from']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('model_prices');
    }
};
