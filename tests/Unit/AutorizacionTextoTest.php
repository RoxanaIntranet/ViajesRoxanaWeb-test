<?php

namespace Tests\Unit;

use App\Models\Autorizacion;
use App\Services\AutorizacionTexto;
use Tests\TestCase;

class AutorizacionTextoTest extends TestCase
{
    public function test_plain_lines_become_paragraphs_and_stay_stable(): void
    {
        $html = AutorizacionTexto::canonical("Sábado 15.\nDura 3 horas.");

        $this->assertSame('<p>Sábado 15.</p><p>Dura 3 horas.</p>', $html);
        $this->assertSame($html, AutorizacionTexto::canonical($html));
    }

    public function test_bold_and_title_stay_and_hidden_styles_do_not(): void
    {
        $html = AutorizacionTexto::canonical(
            '<h1>Salida</h1><p onclick="alert(1)">Hola <b>padre</b></p><script>alert(1)</script><p style="color:#fff;font-size:1px">cláusula</p><img src="x" alt="secreto">'
        );

        $this->assertSame('<h2>Salida</h2><p>Hola <strong>padre</strong></p><p>cláusula</p>', $html);
        $this->assertStringNotContainsString('script', $html);
        $this->assertStringNotContainsString('style', $html);
        $this->assertStringNotContainsString('onclick', $html);
        $this->assertStringNotContainsString('secreto', $html);
    }

    public function test_equivalent_plain_and_html_share_a_hash_but_bold_does_not(): void
    {
        $base = [
            'titulo' => 'Salida',
            'si_no_autoriza' => '',
        ];
        $plano = Autorizacion::hashContenido($base + ['detalle' => "Hola\nMundo"]);
        $html = Autorizacion::hashContenido($base + ['detalle' => '<p>Hola</p><p>Mundo</p>']);
        $negrita = Autorizacion::hashContenido($base + ['detalle' => '<p>Hola</p><p><strong>Mundo</strong></p>']);

        $this->assertSame($plano, $html);
        $this->assertNotSame($plano, $negrita);
    }

    public function test_ampersand_and_list_survive_a_second_pass(): void
    {
        $html = AutorizacionTexto::canonical('<p>Tom &amp; Jerry</p><ul><li>Chaleco</li><li></li><li>Snack</li></ul>');
        $otra = AutorizacionTexto::canonical($html);

        $this->assertSame('<p>Tom &amp; Jerry</p><ul><li>Chaleco</li><li>Snack</li></ul>', $html);
        $this->assertSame($html, $otra);
        $this->assertSame("Tom & Jerry\n• Chaleco\n• Snack", AutorizacionTexto::plano($html));
    }
}
