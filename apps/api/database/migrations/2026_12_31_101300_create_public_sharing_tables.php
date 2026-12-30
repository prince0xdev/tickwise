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
        // Everything is private until the person turns it on.
        Schema::create('public_profiles', function (Blueprint $table) {
            $table->foreignUuid('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->boolean('enabled')->default(false);
            $table->text('bio')->nullable();
            $table->boolean('show_total_time')->default(false);
            $table->boolean('show_languages')->default(false);
            $table->boolean('show_projects')->default(false);
            $table->boolean('show_ai')->default(false);
            $table->boolean('in_public_leaderboard')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('embeds', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->index()->constrained()->cascadeOnDelete();
            $table->string('kind', 16);
            $table->string('range', 16);
            $table->string('token', 64)->unique()->comment('Part of a public address: it only opens this picture');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('embeds');
        Schema::dropIfExists('public_profiles');
    }
};
