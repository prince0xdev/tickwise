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
        Schema::create('goals', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('metric', 16);
            $table->string('direction', 16);
            $table->decimal('target', 14, 2)->comment('Seconds for a time, dollars for a cost');
            $table->string('period', 8);
            $table->json('languages')->default(new Expression("('[]')"));
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('goal_project', function (Blueprint $table) {
            $table->foreignUuid('goal_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->index()->constrained()->cascadeOnDelete();

            $table->primary(['goal_id', 'project_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('goal_project');
        Schema::dropIfExists('goals');
    }
};
