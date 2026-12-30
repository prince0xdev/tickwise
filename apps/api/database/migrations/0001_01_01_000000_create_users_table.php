<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('username');
            $table->string('email');
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password')->nullable()->comment('Empty for a person who only signs in with GitHub');
            $table->string('github_id')->nullable()->unique();
            $table->string('name')->nullable();
            $table->string('avatar_url', 2048)->nullable();
            $table->timestamps();
        });

        // "Ada" and "ada" are the same person. The schema builder has no unique index on an expression,
        // and MySQL wants one more pair of parentheses than the others.
        $lower = DB::getDriverName() === 'mysql' ? '(lower(%s))' : 'lower(%s)';
        foreach (['username', 'email'] as $column) {
            DB::statement("CREATE UNIQUE INDEX users_{$column}_unique ON users (".sprintf($lower, $column).')');
        }

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignUuid('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sessions');
        Schema::dropIfExists('users');
    }
};
