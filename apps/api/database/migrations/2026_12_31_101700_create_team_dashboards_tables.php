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
        Schema::create('team_dashboards', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('team_id')->index()->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->json('project_names')->default(new Expression("('[]')"));
            $table->boolean('anonymous')->default(false);
            $table->timestamps();
        });

        Schema::create('team_dashboard_user', function (Blueprint $table) {
            $table->foreignUuid('team_dashboard_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();

            $table->primary(['team_dashboard_id', 'user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('team_dashboard_user');
        Schema::dropIfExists('team_dashboards');
    }
};
