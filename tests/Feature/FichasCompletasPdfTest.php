<?php

namespace Tests\Feature;

use App\Models\ContactoEmergencia;
use App\Models\Equipaje;
use App\Models\Grupo;
use App\Models\Hijo;
use App\Models\Inscripcion;
use App\Models\NutricionFicha;
use App\Models\Paquete;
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
            'parentesco' => 1,
        ]);
        $hijo = Hijo::factory()->for($padre)->create([
            'nombres' => 'Pedro López',
            'doc_tipo' => 'DNI',
            'doc_numero' => '12345678',
            'fecha_nacimiento' => '2014-03-15',
            'genero' => 'masculino',
            'pais_origen' => 'Perú',
            'celular' => '912000111',
            'grado' => '5°',
            'seccion' => 'A',
            'informacion_adicional' => 'Llamar primero a Rosa, la abuela.',
            'password_hijo' => 'secreto-no-va-en-el-pdf',
        ]);
        $paquete = Paquete::create([
            'nombre' => 'Viaje',
            'destino' => 'Cusco',
            'activo' => true,
        ]);
        $grupo = Grupo::create([
            'paquete_id' => $paquete->id,
            'nombre' => 'Innova School',
            'fecha_inicio' => now()->toDateString(),
            'fecha_fin' => now()->addDay()->toDateString(),
            'activo' => true,
        ]);
        Inscripcion::create([
            'hijo_id' => $hijo->id,
            'paquete_id' => $paquete->id,
            'grupo_id' => $grupo->id,
            'usuario_id' => $padre->id,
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
                'tipo' => 'agencia',
                'nombre' => 'Medix Travel',
                'numero_poliza' => 'VIAJE-2026-012',
            ], [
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
            'reaccion_alergia' => 'Dato antiguo que ya no se pregunta',
            'indicaciones_reaccion' => 'Otra indicación antigua',
            'alimento_evitar' => '__NO_APLICA__',
            'especificar_dieta' => 'Omnívora',
            'detalle_preferencia_alimentaria' => 'Cena temprano',
            'peso' => 45,
            'talla' => 1.55,
            'restriccion_cultural' => 'Campo antiguo',
            'necesidades_comidas' => 'Campo antiguo de comidas',
            'porcentaje_nutricion' => 100,
        ]);
        Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_CABINA,
            'num_etiqueta' => 'CAB-204',
            'color' => 'Azul',
            'marca' => 'Samsonite',
            'caracteristicas' => 'Maleta azul con cinta roja en el asa principal.',
            'estado_maleta' => 'sin_danos',
            'tiene_comprobante' => true,
            'lugar_regis' => 'casa',
        ]);
        Equipaje::factory()->for($hijo)->create([
            'tip_maleta' => Equipaje::TIPO_BODEGA,
            'caracteristicas' => 'Maleta negra grande con una etiqueta amarilla.',
            'estado_maleta' => 'con_danos',
            'tiene_comprobante' => false,
            'lugar_regis' => 'colegio',
        ]);

        $datos = FichasCompletasPdf::datos($hijo);
        $html = view('fichas.completas-pdf', $datos)->render();
        $aviso = collect($datos['personales']['emergencias'][0]['filas'])
            ->firstWhere('etiqueta', 'Recibe notificaciones');
        $this->assertStringContainsString('FICHA DEL', $html);
        $this->assertStringContainsString('ESTUDIANTE', $html);
        $this->assertStringContainsString('data:image/jpeg;base64,', $html);
        $this->assertStringContainsString('Innova School', $html);
        $this->assertStringContainsString('A - 5°', $html);
        $this->assertStringContainsString('María López', $html);
        $this->assertStringContainsString('Padre', $html);
        $this->assertStringContainsString('Pedro López', $html);
        $this->assertStringContainsString('Datos personales', $html);
        $this->assertStringContainsString('Documento de identidad', $html);
        $this->assertStringContainsString('12345678', $html);
        $this->assertStringContainsString('15/03/2014', $html);
        $this->assertStringContainsString('Masculino', $html);
        $this->assertSame("María López\nRosa Pérez", $aviso['valor']);
        $this->assertNull($aviso['badge']);
        $this->assertStringContainsString('Rosa Pérez', $html);
        $this->assertStringNotContainsString('Llamar primero a Rosa, la abuela.', $html);
        $this->assertStringContainsString('Ficha médica', $html);
        $this->assertStringContainsString('Grupo sanguíneo', $html);
        $this->assertStringContainsString('positivo (+)', $html);
        $this->assertStringContainsString('Asma', $html);
        $this->assertStringContainsString('Salbutamol', $html);
        $this->assertStringContainsString('Penicilina', $html);
        $this->assertStringContainsString('Pacífico', $html);
        $this->assertStringNotContainsString('Seguro de viaje', $html);
        $this->assertStringNotContainsString('Medix Travel', $html);
        $this->assertStringNotContainsString('VIAJE-2026-012', $html);
        $this->assertStringContainsString('Tétano', $html);
        $this->assertStringNotContainsString('Dosis COVID: 2', $html);
        $this->assertStringNotContainsString('receta.pdf', $html);
        $this->assertStringContainsString('Ficha nutricional', $html);
        $this->assertStringContainsString('Lactosa', $html);
        $this->assertStringContainsString('Variada (incluye carnes y vegetales)', $html);
        $this->assertStringNotContainsString('Come de todo', $html);
        $this->assertStringContainsString('Cena temprano', $html);
        $this->assertStringNotContainsString('Dato antiguo que ya no se pregunta', $html);
        $this->assertStringNotContainsString('Otra indicación antigua', $html);
        $this->assertStringNotContainsString('Campo antiguo de comidas', $html);
        $this->assertStringContainsString('Equipaje', $html);
        $this->assertStringContainsString('Maleta de cabina (8 kg)', $html);
        $this->assertStringContainsString('Maleta de bodega (23 kg)', $html);
        $this->assertStringNotContainsString('CAB-204', $html);
        $this->assertStringNotContainsString('Samsonite', $html);
        $this->assertStringContainsString('Maleta azul con cinta roja', $html);
        $this->assertStringContainsString('Maleta negra grande', $html);
        $this->assertStringContainsString('Sin daños', $html);
        $this->assertStringContainsString('Con daños o desgaste', $html);
        $this->assertStringNotContainsString('Número de etiqueta', $html);
        $this->assertStringNotContainsString('Lugar de registro', $html);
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
