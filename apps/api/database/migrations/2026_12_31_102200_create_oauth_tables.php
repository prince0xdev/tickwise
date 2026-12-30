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
        Schema::create('oauth_apps', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('client_id', 64)->unique();
            $table->char('client_secret_hash', 64)->nullable()->comment('Empty for an app that cannot keep a secret');
            $table->json('redirect_uris');
            $table->boolean('confidential')->default(true);
            $table->timestamps();
        });

        // From the app's request to the code it exchanges: each one works once, for a few minutes.
        Schema::create('oauth_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('oauth_app_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignUuid('user_id')->nullable()->index()->comment('Who answered')->constrained()->cascadeOnDelete();
            $table->string('redirect_uri', 2048);
            $table->json('scopes');
            $table->text('state')->nullable();
            $table->string('code_challenge', 128);
            $table->char('code_hash', 64)->nullable()->unique();
            $table->timestamp('expires_at')->index();
            $table->timestamps();
        });

        Schema::create('oauth_grants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('oauth_app_id')->index()->constrained()->cascadeOnDelete();
            $table->json('scopes');
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'oauth_app_id']);
        });

        Schema::create('oauth_tokens', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('oauth_grant_id')->index()->constrained()->cascadeOnDelete();
            $table->char('access_token_hash', 64)->unique();
            $table->char('refresh_token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->timestamp('refresh_expires_at')->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('oauth_tokens');
        Schema::dropIfExists('oauth_grants');
        Schema::dropIfExists('oauth_requests');
        Schema::dropIfExists('oauth_apps');
    }
};
