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
        // Without a row here, a team sees nothing of a member.
        Schema::create('sharing_consents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('team_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('user_id')->index()->constrained()->cascadeOnDelete();
            $table->boolean('share_human_time')->default(false);
            $table->boolean('share_agent_time')->default(false);
            $table->boolean('share_ai_cost')->default(false);
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();

            $table->unique(['team_id', 'user_id']);
        });

        Schema::create('project_sharing_consent', function (Blueprint $table) {
            $table->foreignUuid('sharing_consent_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->index()->constrained()->cascadeOnDelete();

            $table->primary(['sharing_consent_id', 'project_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('project_sharing_consent');
        Schema::dropIfExists('sharing_consents');
    }
};
