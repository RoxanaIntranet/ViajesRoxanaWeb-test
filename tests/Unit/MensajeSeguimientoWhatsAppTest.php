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

    public function test_la_plantilla_usa_hija_hijo_o_hijo_a_segun_el_genero(): void
    {
        $base = ['Ya estamos a bordo', 'María López', 'Ana López', 'Promoción 2026', 'Bus 1', 'https://gps.example/bus', true];

        $hija = WhatsAppService::armarMensajeSeguimiento(...[...$base, ['femenino']]);
        $hijo = WhatsAppService::armarMensajeSeguimiento(...[...$base, ['masculino']]);
        $sinGenero = WhatsAppService::armarMensajeSeguimiento(...[...$base, [null]]);
        $otro = WhatsAppService::armarMensajeSeguimiento(...[...$base, ['otro']]);

        $this->assertStringContainsString('Su hija *Ana López*', $hija);
        $this->assertStringContainsString('Su hijo *Ana López*', $hijo);
        $this->assertStringContainsString('Su hijo(a) *Ana López*', $sinGenero);
        $this->assertStringContainsString('Su hijo(a) *Ana López*', $otro);
    }

    public function test_varios_hijos_usan_el_plural_segun_si_comparten_genero(): void
    {
        $hijas = WhatsAppService::plantillaSeguimientoViaje(
            'María López',
            'Ana López, Lucía López',
            'Ya estamos a bordo',
            'Promoción 2026',
            'https://gps.example/bus',
            ['femenino', 'femenino'],
        );
        $mezcla = WhatsAppService::plantillaSeguimientoViaje(
            'María López',
            'Ana López, Luis López',
            'Ya estamos a bordo',
            'Promoción 2026',
            'https://gps.example/bus',
            ['femenino', 'masculino'],
        );

        $this->assertStringContainsString('Sus hijas *Ana López, Lucía López*', $hijas);
        $this->assertStringContainsString('Sus hijos(as) *Ana López, Luis López*', $mezcla);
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

    public function test_sin_plantilla_envia_el_texto_aunque_no_tenga_huecos(): void
    {
        $mensaje = WhatsAppService::armarMensajeSeguimiento(
            'Estimados padres, mañana salimos a las 6 am.',
            'María López',
            'Ana López',
            'Promoción 2026',
            'Bus 1',
            'https://gps.example/bus',
            false,
        );

        $this->assertSame('Estimados padres, mañana salimos a las 6 am.', $mensaje);
        $this->assertFalse(WhatsAppService::requiereEnlaceMapa('Estimados padres, mañana salimos a las 6 am.', false));
        $this->assertTrue(WhatsAppService::requiereEnlaceMapa('Mapa: {mapa}', false));
    }
}
