<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Ficha de {{ $alumno }}</title>
    <style>
        /*
         * @page { margin } no se aplica en este DomPDF: el contenido queda
         * pegado al canto. El margen real es el padding del body.
         */
        @page { margin: 0; }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9px;
            line-height: 1.35;
            color: #1f2937;
            padding: 16mm 14mm 14mm 14mm;
        }

        .cabecera { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .cabecera td { vertical-align: middle; }
        .logo { height: 44px; }
        .titulo {
            text-align: right;
            font-size: 16px;
            font-weight: bold;
            letter-spacing: 0.3px;
            color: #1a1a1a;
        }
        .titulo-rojo { color: #e23b32; }
        .fecha {
            margin-top: 2px;
            color: #9ca3af;
            font-size: 7.5px;
            font-weight: normal;
            letter-spacing: 0;
        }

        /*
         * El marco va en la celda, no en un div con overflow.
         * DomPDF recorta ese borde y en el PDF no se ve.
         */
        .marco { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .marco-caja { padding: 0; vertical-align: top; }
        .marco-gris { border: 1.25pt solid #d1d5db; }
        .marco-roja { border: 1.25pt solid #e23b32; }
        .marco-azul { border: 1.25pt solid #1d74c7; }
        .marco-verde { border: 1.25pt solid #1b8a45; }
        .marco-naranja { border: 1.25pt solid #c66a13; }
        .resumen { margin-bottom: 2px; }
        .resumen-tabla { width: 100%; border-collapse: collapse; }
        .resumen td { vertical-align: middle; padding: 8px 8px; width: 33%; }
        .resumen .divisor { border-left: 1px solid #e5e7eb; }
        .mini { color: #9ca3af; font-size: 7.5px; }
        .mini-valor { color: #111827; font-size: 10px; font-weight: bold; margin-top: 1px; }
        .mini-icono { width: 16px; padding-right: 4px; }

        .card { page-break-inside: avoid; }

        .barra-roja { background: #e23b32; }
        .barra-azul { background: #1d74c7; }
        .barra-verde { background: #1b8a45; }
        .barra-naranja { background: #c66a13; }
        .head { width: 100%; border-collapse: collapse; }
        .head td { color: #ffffff; vertical-align: middle; }
        .head-titulo { font-size: 12px; font-weight: bold; padding: 7px 8px 7px 10px; width: 42%; }
        .head-ayuda { font-size: 7.5px; text-align: right; padding: 7px 10px 7px 6px; }
        .head-icono { width: 14px; height: 14px; vertical-align: middle; margin-right: 4px; }

        .cols { width: 100%; border-collapse: collapse; }
        .cols > tbody > tr > td { vertical-align: top; width: 50%; padding: 8px 10px 6px; }
        .marco-roja .col-der { border-left: 1px solid #f3d4d2; }
        .marco-azul .col-der { border-left: 1px solid #d5e6f6; }
        .marco-verde .col-der { border-left: 1px solid #d5eedf; }
        .solo { padding: 8px 10px 6px; }

        .sub { font-size: 9px; font-weight: bold; padding: 4px 6px; margin: 0 0 2px; }
        .sub-roja { background: #fdecec; color: #e23b32; }
        .sub-verde { background: #e7f6ee; color: #1b8a45; }
        .sub-naranja { background: #fff1df; color: #a9550a; }
        .sub-espacio { margin-top: 8px; }

        .filas { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .filas td {
            border-bottom: 1px solid #e6e8ec;
            padding: 4px 1px;
            vertical-align: middle;
        }
        .filas tr:last-child td { border-bottom: 0; }
        .etiqueta { color: #6b7280; font-size: 8px; width: 56%; }
        .valor {
            color: #111827;
            font-size: 9.5px;
            font-weight: bold;
            text-align: right;
            overflow-wrap: anywhere;
            word-break: break-word;
            word-wrap: break-word;
        }

        .badge {
            display: inline-block;
            color: #ffffff;
            font-size: 8px;
            font-weight: bold;
            line-height: 1;
            padding: 2px 7px 3px;
            border-radius: 8px;
        }
        .badge-si { background: #1b8a45; }

        .maleta { padding: 8px 10px 9px; page-break-inside: avoid; }
        .maleta + .maleta { border-top: 1px solid #f0d8c2; }
        .fotos { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: fixed; }
        .fotos td { padding: 0 3px; text-align: center; vertical-align: top; }
        .foto-marco { height: 72px; border: 1px solid #e5e7eb; background: #f9fafb; padding: 3px; }
        .foto-marco img { display: block; width: auto; height: auto; max-width: 100%; max-height: 66px; margin: 0 auto; }
        .foto-etiqueta { color: #6b7280; font-size: 7px; padding-top: 2px; }
    </style>
</head>
<body>
@php
    // Pastillas Sí/No y filas de etiqueta/valor se repiten en los tres bloques.
    $filasHtml = function (array $filas): string {
        if ($filas === []) {
            return '';
        }

        $html = '<table class="filas" cellpadding="0" cellspacing="0">';
        foreach ($filas as $fila) {
            $badge = $fila['badge'] ?? null;
            if ($badge === 'si') {
                $valor = '<span class="badge badge-si">Sí</span>';
            } else {
                $valor = nl2br(e($fila['valor']));
            }

            $html .= '<tr><td class="etiqueta">'.e($fila['etiqueta']).'</td><td class="valor">'.$valor.'</td></tr>';
        }

        return $html.'</table>';
    };

    // Trazo fino: DomPDF rellena mal los SVG sólidos y el icono queda un borrón.
    $icono = function (string $cuerpo, string $color): string {
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'.$color.'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'.$cuerpo.'</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    };

    $persona = '<circle cx="12" cy="8" r="3.1"/><path d="M5.5 19.2c1.2-3.1 3.4-4.6 6.5-4.6s5.3 1.5 6.5 4.6"/>';
    $colegio = '<path d="M4 20V10l8-5 8 5v10"/><path d="M9 20v-5h6v5"/><path d="M4 10h16"/>';
    $escudo = '<path d="M12 3.5l7 2.6v5.4c0 4-2.7 6.8-7 8-4.3-1.2-7-4-7-8V6.1l7-2.6z"/><path d="M9 12.1l2 2 4-4"/>';
    $corazon = '<path d="M12 19.2s-5.8-3.6-5.8-7.6a3.2 3.2 0 0 1 5.8-1.8 3.2 3.2 0 0 1 5.8 1.8c0 4-5.8 7.6-5.8 7.6z"/>';
    $cubiertos = '<path d="M7 3v6M5.2 3v4.2a1.8 1.8 0 0 0 3.6 0V3M7 9v12"/><path d="M16 3c-1.3 1.6-1.8 3.2-1.8 5v2.2h3.6V3M17.8 10.2V21"/>';
    $maleta = '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M8 11v5M16 11v5"/>';

    $gris = '#6B7280';
@endphp

<table class="cabecera" cellpadding="0" cellspacing="0">
    <tr>
        <td>
            @if ($logoSrc)
                <img src="{{ $logoSrc }}" alt="Viajes Roxana" class="logo">
            @endif
        </td>
        <td class="titulo">
            FICHA DEL <span class="titulo-rojo">ESTUDIANTE</span>
            <div class="fecha">Generada el {{ $generadoEn }}</div>
        </td>
    </tr>
</table>

<table class="marco resumen" cellpadding="0" cellspacing="0">
<tr>
<td class="marco-caja marco-gris">
<table class="resumen-tabla" cellpadding="0" cellspacing="0">
    <tr>
        <td align="center">
            <table cellpadding="0" cellspacing="0">
                <tr>
                    <td class="mini-icono">
                        <img src="{{ $icono($persona, $gris) }}" alt="" width="15" height="15">
                    </td>
                    <td>
                        <div class="mini">Nombre</div>
                        <div class="mini-valor">{{ $resumen['nombre'] }}</div>
                    </td>
                </tr>
            </table>
        </td>
        <td class="divisor" align="center">
            <table cellpadding="0" cellspacing="0">
                <tr>
                    <td class="mini-icono">
                        <img src="{{ $icono($colegio, $gris) }}" alt="" width="15" height="15">
                    </td>
                    <td>
                        <div class="mini">Colegio</div>
                        <div class="mini-valor">{{ $resumen['colegio'] }}</div>
                    </td>
                </tr>
            </table>
        </td>
        <td class="divisor" align="center">
            <table cellpadding="0" cellspacing="0">
                <tr>
                    <td class="mini-icono">
                        <img src="{{ $icono($escudo, $gris) }}" alt="" width="15" height="15">
                    </td>
                    <td>
                        <div class="mini">Sección - Grado</div>
                        <div class="mini-valor">{{ $resumen['seccion_grado'] }}</div>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</td>
</tr>
</table>

<table class="marco card" cellpadding="0" cellspacing="0">
<tr>
<td class="marco-caja marco-roja">
    <div class="barra-roja">
        <table class="head" cellpadding="0" cellspacing="0">
            <tr>
                <td class="head-titulo">
                    <img class="head-icono" src="{{ $icono($persona, '#ffffff') }}" alt="">
                    Datos personales
                </td>
                <td class="head-ayuda">Información de identificación y contacto</td>
            </tr>
        </table>
    </div>
            <table class="cols" cellpadding="0" cellspacing="0">
                <tr>
                    <td>
                        <div class="sub sub-roja">Identidad y datos del estudiante</div>
                        {!! $filasHtml($personales['estudiante']) !!}
                    </td>
                    <td class="col-der">
                        <div class="sub sub-roja">Contacto principal</div>
                        {!! $filasHtml($personales['responsable']) !!}

                        @foreach ($personales['emergencias'] as $emergencia)
                            <div class="sub sub-roja sub-espacio">{{ $emergencia['titulo'] }}</div>
                            {!! $filasHtml($emergencia['filas']) !!}
                        @endforeach
                    </td>
                </tr>
            </table>
</td>
</tr>
</table>

<table class="marco card" cellpadding="0" cellspacing="0">
<tr>
<td class="marco-caja marco-azul">
    <div class="barra-azul">
        <table class="head" cellpadding="0" cellspacing="0">
            <tr>
                <td class="head-titulo">
                    <img class="head-icono" src="{{ $icono($corazon, '#ffffff') }}" alt="">
                    Ficha médica
                </td>
                <td class="head-ayuda">Información clave para acompañamiento y atención</td>
            </tr>
        </table>
    </div>
            @if ($medica['derecha'] === [])
                <div class="solo">{!! $filasHtml($medica['izquierda']) !!}</div>
            @else
                <table class="cols" cellpadding="0" cellspacing="0">
                    <tr>
                        <td>{!! $filasHtml($medica['izquierda']) !!}</td>
                        <td class="col-der">{!! $filasHtml($medica['derecha']) !!}</td>
                    </tr>
                </table>
            @endif
</td>
</tr>
</table>

<table class="marco card" cellpadding="0" cellspacing="0">
<tr>
<td class="marco-caja marco-verde">
    <div class="barra-verde">
        <table class="head" cellpadding="0" cellspacing="0">
            <tr>
                <td class="head-titulo">
                    <img class="head-icono" src="{{ $icono($cubiertos, '#ffffff') }}" alt="">
                    Ficha nutricional
                </td>
                <td class="head-ayuda">Preferencias, restricciones y cuidados de alimentación</td>
            </tr>
        </table>
    </div>
            @if ($nutricion['habitos'] === [])
                <div class="solo">{!! $filasHtml($nutricion['alergias']) !!}</div>
            @else
                <table class="cols" cellpadding="0" cellspacing="0">
                    <tr>
                        <td>
                            <div class="sub sub-verde">Alergias y alimentación</div>
                            {!! $filasHtml($nutricion['alergias']) !!}
                        </td>
                        <td class="col-der">
                            <div class="sub sub-verde">Preferencias y cuidados alimentarios</div>
                            {!! $filasHtml($nutricion['habitos']) !!}
                        </td>
                    </tr>
                </table>
            @endif
</td>
</tr>
</table>

<table class="marco" cellpadding="0" cellspacing="0">
<tr>
<td class="marco-caja marco-naranja">
    <div class="barra-naranja">
        <table class="head" cellpadding="0" cellspacing="0">
            <tr>
                <td class="head-titulo">
                    <img class="head-icono" src="{{ $icono($maleta, '#ffffff') }}" alt="">
                    Equipaje
                </td>
                <td class="head-ayuda">Registro e identificación de la maleta</td>
            </tr>
        </table>
    </div>
    @forelse ($equipaje['maletas'] as $indice => $maletaRegistrada)
        <div class="maleta">
            <div class="sub sub-naranja">{{ $indice + 1 }}. {{ $maletaRegistrada['titulo'] }}</div>
            {!! $filasHtml($maletaRegistrada['filas']) !!}
            @if ($maletaRegistrada['imagenes'] !== [])
                <table class="fotos" cellpadding="0" cellspacing="0">
                    <tr>
                        @foreach ($maletaRegistrada['imagenes'] as $imagen)
                            <td>
                                <div class="foto-marco"><img src="{{ $imagen['src'] }}" alt="{{ $imagen['etiqueta'] }}"></div>
                                <div class="foto-etiqueta">{{ $imagen['etiqueta'] }}</div>
                            </td>
                        @endforeach
                    </tr>
                </table>
            @endif
        </div>
    @empty
        <div class="solo">{!! $filasHtml([['etiqueta' => 'Estado', 'valor' => 'Sin equipaje registrado', 'badge' => null]]) !!}</div>
    @endforelse
</td>
</tr>
</table>
</body>
</html>
