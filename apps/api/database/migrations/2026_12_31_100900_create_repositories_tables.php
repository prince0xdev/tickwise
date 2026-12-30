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
        Schema::create('repositories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('integration_id')->index()->constrained()->cascadeOnDelete();
            $table->string('provider', 16);
            $table->string('full_name');
            $table->string('url', 2048);
            $table->text('hook_secret')->nullable()->comment('Encrypted, to check what the provider sends');
            $table->timestamps();

            $table->unique(['user_id', 'provider', 'full_name']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->foreignUuid('repository_id')->nullable()->index()->constrained()->nullOnDelete();
        });

        Schema::create('commits', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('repository_id')->constrained()->cascadeOnDelete();
            $table->string('sha', 64);
            $table->text('message');
            $table->string('author');
            $table->string('branch')->nullable();
            $table->timestamp('committed_at');
            $table->unsignedInteger('human_seconds')->default(0);
            $table->unsignedInteger('agent_seconds')->default(0);
            $table->timestamps();

            $table->unique(['repository_id', 'sha']);
            $table->index(['repository_id', 'committed_at']);
        });

        Schema::create('pull_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('repository_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('number');
            $table->string('title', 1024);
            $table->string('state', 16);
            $table->string('url', 2048);
            $table->string('branch')->nullable();
            $table->unsignedInteger('commits_count')->default(0);
            $table->unsignedInteger('human_seconds')->default(0);
            $table->unsignedInteger('agent_seconds')->default(0);
            $table->timestamps();

            $table->unique(['repository_id', 'number']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('pull_requests');
        Schema::dropIfExists('commits');
        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['repository_id']);
            $table->dropIndex(['repository_id']);
            $table->dropColumn('repository_id');
        });
        Schema::dropIfExists('repositories');
    }
};
