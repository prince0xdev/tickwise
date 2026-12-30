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
        // Numbers only: never a prompt, an answer, a command or its output.
        Schema::create('ai_usage_events', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('client_id')->comment('The identifier made by the client, to ignore duplicates');
            $table->foreignUuid('ai_session_id')->nullable()->index()->comment('Codex and Copilot may not say it')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignUuid('model_price_id')->nullable()->index()->comment('The price used for the cost')->constrained()->nullOnDelete();
            $table->string('tool', 16);
            $table->string('model')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('occurred_at');
            $table->unsignedBigInteger('input_tokens')->default(0);
            $table->unsignedBigInteger('output_tokens')->default(0);
            $table->unsignedBigInteger('cache_read_tokens')->default(0);
            $table->unsignedBigInteger('cache_write_tokens')->default(0);
            $table->decimal('reported_cost_usd', 16, 8)->nullable()->comment('What the agent says');
            $table->decimal('cost_usd', 16, 8)->default(0)->comment('An estimate, kept as it was that day');
            $table->unsignedInteger('lines_changed')->default(0);
            $table->decimal('agent_seconds', 14, 3)->default(0);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['user_id', 'client_id']);
            $table->index(['user_id', 'occurred_at']);
            $table->index(['project_id', 'occurred_at']);
        });

        // Copilot CLI repeats the totals of its process: only the difference with the last ones counts.
        Schema::create('agent_counters', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('tool', 16);
            $table->string('process');
            $table->json('totals');
            $table->timestamps();

            $table->unique(['user_id', 'tool', 'process']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('agent_counters');
        Schema::dropIfExists('ai_usage_events');
    }
};
