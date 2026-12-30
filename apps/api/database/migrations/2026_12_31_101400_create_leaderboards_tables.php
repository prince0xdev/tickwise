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
        Schema::create('leaderboards', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('owner_id')->index()->constrained('users')->cascadeOnDelete();
            $table->string('name');
            $table->string('metric', 16)->default('human_time');
            $table->timestamps();
        });

        Schema::create('leaderboard_user', function (Blueprint $table) {
            $table->foreignUuid('leaderboard_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['leaderboard_id', 'user_id']);
        });

        Schema::create('leaderboard_invitations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('leaderboard_id')->constrained()->cascadeOnDelete();
            $table->string('email');
            $table->char('token_hash', 64)->unique();
            $table->timestamp('expires_at')->index();
            $table->timestamps();

            $table->unique(['leaderboard_id', 'email']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('leaderboard_invitations');
        Schema::dropIfExists('leaderboard_user');
        Schema::dropIfExists('leaderboards');
    }
};
