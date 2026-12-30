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
        // Both tables are calculated from the heartbeats, and can be emptied and filled again.
        Schema::create('durations', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->index()->constrained()->cascadeOnDelete();
            $table->decimal('start_time', 16, 6);
            $table->decimal('end_time', 16, 6);
            $table->string('category', 32);
            $table->string('source', 16)->default('human');

            $table->index(['user_id', 'start_time']);
        });

        Schema::create('daily_summaries', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->constrained()->cascadeOnDelete();
            $table->date('date')->comment('The day where the person is, not in UTC');
            $table->string('dimension', 16)->comment('What the row counts: project, language, editor, machine, branch, file or category');
            $table->string('value', 2048)->nullable();
            $table->decimal('human_seconds', 12, 6);

            $table->index(['user_id', 'date', 'dimension']);
            $table->index(['project_id', 'date', 'dimension']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('daily_summaries');
        Schema::dropIfExists('durations');
    }
};
