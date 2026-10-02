<?php

namespace Tests\Unit;

use App\Services\WhatsAppService;
use Carbon\Carbon;
use Tests\TestCase;

class MensajeSeguimientoWhatsAppTest extends TestCase
{
    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_sin_huecos_conserva_la_plantilla_fija(): void
    {
        $mensaje = WhatsAppService::armarMensajeSeguimiento(
            'Ya estamos a bordo',
            'María López',
            'Ana López',
            'Promoción 2026',
            'Bus 1',
            'https://gps.example/bus',
        );

        $this->assertStringContainsString('Hola, *María López*', $mensaje);
        $this->assertStringContainsString('Su hijo(a) *Ana López* Ya estamos a bordo', $mensaje);
        $this->assertStringContainsString('https://gps.example/bus', $mensaje);
        $this->assertTrue(WhatsAppService::requiereEnlaceMapa('Ya estamos a bordo'));
    }

    public function test_con_huecos_reemplaza_solo_los_datos_y_no_envuelve(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-10-02 23:58:00', 'America/Lima'));

        $mensaje = WhatsAppService::armarMensajeSeguimiento(
            "Sr {padre}, {hijo} va en {subgrupo} del grupo {grupo}.\n{hora}\n{mapa}",
            'María López',
            'Ana López',
            'Promoción 2026',
            'Bus 1',
            'https://gps.example/bus',
        );

        $this->assertSame(
            "Sr María, Ana López va en Bus 1 del grupo Promoción 2026.\n11:58 pm\nhttps://gps.example/bus",
            $mensaje,
        );
        $this->assertFalse(WhatsAppService::requiereEnlaceMapa('Su hijo {hijo} llegó.'));
        $this->assertTrue(WhatsAppService::requiereEnlaceMapa('Mapa: {mapa}'));
    }
}
