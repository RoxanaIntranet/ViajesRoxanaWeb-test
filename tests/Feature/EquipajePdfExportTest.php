<?php

namespace Tests\Feature;

use App\Models\Equipaje;
use App\Models\Hijo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EquipajePdfExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_pdf_export_returns_successful_response(): void
    {
        [$user] = $this->createUserWithEquipaje();

        $response = $this->actingAs($user)
            ->get(route('equipaje.export-pdf'));

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_pdf_export_with_specific_hijo_returns_successful_response(): void
    {
        [$user, $hijo] = $this->createUserWithEquipaje();

        $response = $this->actingAs($user)
            ->get(route('equipaje.export-pdf', ['hijo' => $hijo->id]));

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString(
            $hijo->doc_numero,
            $response->headers->get('Content-Disposition')
        );
    }

    public function test_pdf_export_with_nonexistent_hijo_returns_404(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)
            ->get(route('equipaje.export-pdf', ['hijo' => 'nonexistent123']));

        $response->assertStatus(404);
    }

    /**
     * @return array{0: User, 1: Hijo}
     */
    private function createUserWithEquipaje(): array
    {
        $user = User::factory()->create();
        $hijo = Hijo::factory()->for($user)->create();

        Equipaje::factory()->for($hijo)->create();

        return [$user, $hijo];
    }
}
