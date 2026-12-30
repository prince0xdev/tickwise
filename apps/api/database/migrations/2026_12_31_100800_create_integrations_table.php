<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Expression;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('integrations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('provider', 32);
            $table->string('account');
            $table->string('status', 16)->default('connected');
            $table->json('scopes')->default(new Expression("('[]')"));
            $table->json('settings')->default(new Expression("('{}')"));
            $table->text('access_token')->nullable()->comment('Encrypted');
            $table->text('refresh_token')->nullable()->comment('Encrypted');
            $table->timestamp('token_expires_at')->nullable();
            $table->timestamp('connected_at');
            $table->timestamps();

            $table->unique(['user_id', 'provider', 'account']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('integrations');
    }
};
