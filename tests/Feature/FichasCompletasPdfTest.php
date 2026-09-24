<?php

namespace Tests\Feature;

use App\Models\ContactoEmergencia;
use App\Models\Hijo;
use App\Models\NutricionFicha;
use App\Models\SaludFicha;
use App\Models\User;
use App\Services\FichasCompletasPdf;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FichasCompletasPdfTest extends TestCase
{
    use RefreshDatabase;

    public function test_el_pdf_incluye_las_tres_fichas(): void
    {
        $padre = User::factory()->create([
            'name' => 'María López',
            'phone' => '51987654321',
        ]);
        $hijo = Hijo::factory()->for($padre)->create([
            'nombres' => 'Pedro López',
            'doc_tipo' => 'DNI',
            'doc_numero' => '12345678',
            'fecha_nacimiento' => '2014-03-15',
            'genero' => 'masculino',
            'pais_origen' => 'Perú',
            'celular' => '912000111',
            'informacion_adicional' => 'Llamar primero a Rosa, la abuela.',
            'password_hijo' => 'secreto-no-va-en-el-pdf',
        ]);
        ContactoEmergencia::create([
            'hijo_id' => $hijo->id,
            'nombre' => 'Rosa Pérez',
            'parentesco' => 'Abuelo(a)',
            'telefono' => '51912345678',
            'recibe_notificaciones' => true,
            'es_principal' => true,
        ]);
        SaludFicha::create([
            'hijo_id' => $hijo->id,
            'grupo_sanguineo' => 'O',
            'factor_rh' => '+',
            'tratamientos_actuales' => [[
                'condicion_medica' => 'Asma',
                'medicamento' => 'Salbutamol',
                'frecuencia' => 'Cada 8 horas',
                'administrador' => '',
                'observaciones' => '',
            ]],
            'enfermedades_preexistentes' => [[
                'enfermedad' => 'Asma',
                'medicamento' => '',
                'frecuencia' => '',
                'administrador' => '',
                'observaciones' => '',
            ]],
            'alergias_medicas' => [[
                'alergia' => 'Penicilina',
                'medicamento_control' => '',
                'frecuencia' => '',
                'administrador' => '',
                'observaciones' => 'Avisar al doctor',
            ]],
            'vacunas_recibidas' => [
                'Tétano' => true,
                'covid_dosis' => '2',
            ],
            'seguros_medicos' => [[
                'tipo' => 'particular',
                'nombre' => 'Pacífico',
                'numero_poliza' => 'POL-9',
                'telefono_contacto' => '014000000',
            ]],
            'informacion_adicional' => 'Usa inhalador en la mañana.',
            'archivos_adjuntos' => ['health_records/1710000000_receta.pdf'],
            'porcentaje_salud' => 100,
        ]);
        NutricionFicha::create([
            'hijo_id' => $hijo->id,
            'alimento_alergia' => 'Lactosa',
            'alimento_evitar' => '__NO_APLICA__',
            'especificar_dieta' => 'Omnívora',
            'detalle_preferencia_alimentaria' => 'Cena temprano',
            'porcentaje_nutricion' => 100,
        ]);

        $html = view('fichas.completas-pdf', FichasCompletasPdf::datos($hijo))->render();

        $this->assertStringContainsString('Pedro López', $html);
        $this->assertStringContainsString('Datos personales', $html);
        $this->assertStringContainsString('DNI 12345678', $html);
        $this->assertStringContainsString('15/03/2014', $html);
        $this->assertStringContainsString('Masculino', $html);
        $this->assertStringContainsString('Rosa Pérez', $html);
        $this->assertStringContainsString('Llamar primero a Rosa, la abuela.', $html);
        $this->assertStringContainsString('Ficha médica', $html);
        $this->assertStringContainsString('O positivo (+)', $html);
        $this->assertStringContainsString('Asma', $html);
        $this->assertStringContainsString('Salbutamol', $html);
        $this->assertStringContainsString('Penicilina', $html);
        $this->assertStringContainsString('Pacífico', $html);
        $this->assertStringContainsString('Tétano', $html);
        $this->assertStringContainsString('Dosis COVID: 2', $html);
        $this->assertStringContainsString('receta.pdf', $html);
        $this->assertStringContainsString('Ficha nutricional', $html);
        $this->assertStringContainsString('Lactosa', $html);
        $this->assertStringContainsString('Come de todo', $html);
        $this->assertStringContainsString('Cena temprano', $html);
        $this->assertStringNotContainsString('__NO_APLICA__', $html);
        $this->assertStringNotContainsString('secreto-no-va-en-el-pdf', $html);
        $this->assertSame('fichas-pedro-lopez.pdf', FichasCompletasPdf::filename($hijo));
    }

    public function test_genera_un_archivo_pdf(): void
    {
        $hijo = Hijo::factory()->create(['nombres' => 'Ana Ruiz']);

        $pdf = FichasCompletasPdf::bytes($hijo);

        $this->assertStringStartsWith('%PDF', $pdf);
    }
}
