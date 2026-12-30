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
        Schema::create('invoices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('number', 32)->nullable()->comment('Given when the invoice is issued');
            $table->string('status', 16)->default('draft');
            $table->string('client_name');
            $table->text('client_address')->nullable();
            $table->char('currency', 3);
            $table->date('from_date');
            $table->date('to_date');
            $table->decimal('tax_rate', 6, 3)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('tax', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->timestamp('issued_at')->nullable();
            $table->date('due_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'number']);
            $table->index(['user_id', 'created_at']);
        });

        Schema::create('invoice_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('invoice_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('project_id')->nullable()->index()->constrained()->nullOnDelete();
            $table->unsignedSmallInteger('position');
            $table->text('description');
            $table->decimal('hours', 10, 4);
            $table->decimal('rate', 12, 2);
            $table->decimal('amount', 14, 2);
            $table->timestamps();

            $table->index(['invoice_id', 'position']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invoice_lines');
        Schema::dropIfExists('invoices');
    }
};
