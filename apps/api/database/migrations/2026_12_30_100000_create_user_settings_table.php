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
        Schema::create('user_settings', function (Blueprint $table) {
            $table->foreignUuid('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->string('timezone', 64)->default('UTC');
            $table->string('locale', 5)->default('en');
            $table->unsignedSmallInteger('idle_timeout_minutes')->default(15);
            $table->string('week_start', 6)->default('monday');
            $table->char('currency', 3)->default('USD');
            $table->boolean('hide_file_names')->default(false);
            $table->boolean('hide_folder_names')->default(false);
            $table->boolean('hide_branch_names')->default(false);
            $table->boolean('hide_project_names')->default(false);
            // MySQL only accepts a default for JSON as an expression.
            $table->json('include')->default(new Expression("('[]')"));
            $table->json('exclude')->default(new Expression("('[]')"));
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_settings');
    }
};
