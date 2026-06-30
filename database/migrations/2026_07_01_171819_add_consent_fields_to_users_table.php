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
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('privacy_policy_accepted')->default(false)->after('rol');
            $table->boolean('terms_accepted')->default(false)->after('privacy_policy_accepted');
            $table->boolean('marketing_accepted')->default(false)->after('terms_accepted');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'privacy_policy_accepted',
                'terms_accepted',
                'marketing_accepted',
            ]);
        });
    }
};
