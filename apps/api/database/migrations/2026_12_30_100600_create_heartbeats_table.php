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
        // The raw data. Everything else is calculated from it.
        Schema::create('heartbeats', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->uuid('client_id')->comment('The identifier made by the client, to ignore duplicates');
            $table->foreignUuid('project_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignUuid('machine_id')->nullable()->index()->constrained()->nullOnDelete();
            $table->uuid('ai_session_id')->nullable();
            $table->decimal('time', 16, 6)->comment('Unix seconds, in UTC');
            $table->string('entity', 2048)->comment('A path, already masked. Never the content');
            $table->string('type', 16);
            $table->string('category', 32)->default('coding');
            $table->string('branch')->nullable();
            $table->string('language')->nullable();
            $table->string('editor')->nullable();
            $table->boolean('is_write')->default(false);
            $table->unsignedInteger('lines')->nullable();
            $table->unsignedInteger('line_number')->nullable();
            $table->unsignedInteger('cursor_position')->nullable();
            $table->unsignedInteger('human_lines_changed')->nullable();
            $table->unsignedInteger('ai_lines_changed')->nullable();
            $table->unsignedInteger('unknown_lines_changed')->nullable();
            $table->timestamp('created_at')->useCurrent();

            // For each person: someone else's identifier must never look like a duplicate.
            $table->unique(['user_id', 'client_id']);
            $table->index(['user_id', 'time']);
            $table->index(['project_id', 'time']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('heartbeats');
    }
};
