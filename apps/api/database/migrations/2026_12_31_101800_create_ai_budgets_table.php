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
        Schema::create('ai_budgets', function (Blueprint $table) {
            $table->foreignUuid('team_id')->primary()->constrained()->cascadeOnDelete();
            $table->decimal('monthly_limit_usd', 14, 2);
            $table->json('alert_thresholds')->default(new Expression("('[80,100]')"));
            $table->date('alerted_month')->nullable()->comment('With the next column: an alert is only sent once');
            $table->unsignedSmallInteger('alerted_threshold')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ai_budgets');
    }
};
