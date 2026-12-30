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
        // Meetings and the like. They never add to the coding time.
        Schema::create('external_durations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->index()->constrained()->nullOnDelete();
            $table->string('external_id');
            $table->string('source', 64);
            $table->string('title')->nullable();
            $table->string('category', 32);
            $table->timestamp('started_at');
            $table->timestamp('ended_at');
            $table->timestamps();

            $table->unique(['user_id', 'source', 'external_id']);
            $table->index(['user_id', 'started_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('external_durations');
    }
};
