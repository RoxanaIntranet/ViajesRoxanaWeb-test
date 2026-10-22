<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfc_event_groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->unsignedInteger('sort_order')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('nfc_modes', function (Blueprint $table) {
            $table->foreignId('event_group_id')
                ->nullable()
                ->after('id')
                ->constrained('nfc_event_groups')
                ->cascadeOnDelete();
        });

        $now = now();
        $groupId = DB::table('nfc_event_groups')->insertGetId([
            'name' => 'General',
            'sort_order' => 1,
            'created_by' => null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('nfc_modes')->whereNull('event_group_id')->update(['event_group_id' => $groupId]);
    }

    public function down(): void
    {
        Schema::table('nfc_modes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('event_group_id');
        });

        Schema::dropIfExists('nfc_event_groups');
    }
};
