<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Fichas de {{ $alumno }}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 9px;
            line-height: 1.35;
            color: #1f2937;
        }

        .page { padding: 18px 22px 14px; }

        .header { width: 100%; border-collapse: collapse; }
        .header td { vertical-align: middle; }
        .logo { height: 34px; }
        .fecha { text-align: right; }
        .fecha-bloque { border-collapse: collapse; margin-left: auto; }
        .fecha-bloque td { vertical-align: middle; }
        .fecha-texto { color: #6b7280; font-size: 8px; text-align: left; padding-left: 6px; }
        .fecha-texto strong { display: block; color: #1f2937; font-size: 10px; margin-top: 1px; }
        .cal { width: 14px; height: 14px; }

        .rule { border: 0; border-top: 2px solid #e31c23; margin: 8px 0 12px; }

        .identidad { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .identidad td { vertical-align: middle; }
        .kicker { color: #6b7280; font-size: 8px; }
        .nombre {
            font-size: 20px;
            font-weight: bold;
            color: #111827;
            letter-spacing: 0.4px;
            margin-top: 1px;
        }

        .seccion { width: 100%; border-collapse: collapse; margin-top: 10px; }
        .seccion-head td {
            background: #fdecec;
            padding: 6px 8px;
            vertical-align: middle;
        }
        .seccion-titulo {
            color: #e31c23;
            font-size: 12px;
            font-weight: bold;
        }
        .icono { width: 18px; padding-right: 6px; }

        .columnas { width: 100%; border-collapse: collapse; }
        .columnas > tbody > tr > td { vertical-align: top; width: 50%; }
        .col-izq { padding-right: 10px; }
        .col-der { padding-left: 10px; }

        .fila { width: 100%; border-collapse: collapse; }
        .fila td {
            border-bottom: 1px solid #e5e7eb;
            padding: 4px 2px;
            vertical-align: top;
        }
        .etiqueta { color: #4b5563; width: 58%; }
        .valor {
            font-weight: bold;
            color: #111827;
            text-align: right;
        }
        .fila-ancha .etiqueta { width: 42%; }
    </style>
</head>
<body>
@php
    $logoPath = public_path('imgs/logo-viajesroxana.png');
    $logoSrc = is_file($logoPath)
        ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath))
        : null;

    $primerNombre = preg_split('/\s+/u', trim($alumno), 2)[0] ?? '';
    $nombreGrande = $primerNombre !== '' ? mb_strtoupper($primerNombre, 'UTF-8') : 'ESTUDIANTE';

    // El mock pone identidad a la izquierda y apoderado/seguro a la derecha.
    // Lo que no entra en esas columnas se imprime al ancho completo para no perder datos.
    $plan = [
        'Datos personales' => [
            'icono' => 'persona',
            'izquierda' => ['Nombres', 'Documento', 'Fecha de nacimiento', 'Género', 'País de origen', 'Celular del estudiante'],
            'derecha' => ['Apoderado', 'Teléfono del apoderado', 'Familiar de aviso', 'Parentesco', 'Teléfono', 'Recibe avisos del viaje'],
            'ancho' => ['Indicación para una emergencia'],
        ],
        'Ficha médica' => [
            'icono' => 'corazon',
            'izquierda' => [
                'Tipo de sangre',
                '¿Tiene enfermedad o condición?',
                'Enfermedad o condición',
                '¿Toma algún medicamento ahora?',
                'Medicamento',
                'Cada cuánto',
                '¿Tiene alguna alergia?',
                'Alergia',
                'Cuidados si hay reacción',
            ],
            'derecha' => [
                '¿Tiene otro seguro de salud?',
                'Nombre del seguro',
                'Número de póliza',
                'Teléfono del seguro',
                'Seguro del viaje',
                'Vacunas',
                'Nota para el doctor',
                'Archivo adjunto',
            ],
            'ancho' => [],
        ],
        'Ficha nutricional' => [
            'icono' => 'cubiertos',
            'izquierda' => [],
            'derecha' => [],
            'ancho' => [],
        ],
    ];

    $iconos = [
        'calendario' => '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#e31c23" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
        'persona' => '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="#e31c23"><circle cx="12" cy="8" r="3.2"/><path d="M5 19.2c1.2-3.2 3.6-4.8 7-4.8s5.8 1.6 7 4.8"/></svg>',
        'corazon' => '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#e31c23"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"/></svg>',
        'cubiertos' => '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e31c23" stroke-width="2" stroke-linecap="round"><path d="M6 3v8M4 3v5a2 2 0 0 0 4 0V3M6 11v10M16 3c-1.5 2-2 4-2 6v3h4V3M18 12v9"/></svg>',
    ];
@endphp

<div class="page">
    <table class="header">
        <tr>
            <td>
                @if ($logoSrc)
                    <img src="{{ $logoSrc }}" alt="Viajes Roxana" class="logo">
                @endif
            </td>
            <td class="fecha">
                <table class="fecha-bloque">
                    <tr>
                        <td>
                            <img class="cal" src="data:image/svg+xml;base64,{{ base64_encode($iconos['calendario']) }}" alt="">
                        </td>
                        <td class="fecha-texto">
                            Ficha generada el
                            <strong>{{ $generadoEn }}</strong>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <hr class="rule">

    <table class="identidad">
        <tr>
            <td style="width: 28px;">
                <img src="data:image/svg+xml;base64,{{ base64_encode($iconos['persona']) }}" alt="" width="22" height="22">
            </td>
            <td>
                <div class="kicker">Ficha del estudiante</div>
                <div class="nombre">{{ $nombreGrande }}</div>
            </td>
        </tr>
    </table>

    @foreach ($secciones as $seccion)
        @php
            $titulo = $seccion['titulo'];
            $filas = $seccion['filas'];
            $mapa = [];
            foreach ($filas as $fila) {
                $mapa[$fila['etiqueta']] = $fila;
            }
            $config = $plan[$titulo] ?? ['icono' => 'persona', 'izquierda' => [], 'derecha' => [], 'ancho' => []];
            $tomar = function (array $etiquetas) use ($mapa): array {
                $elegidas = [];
                foreach ($etiquetas as $etiqueta) {
                    if (isset($mapa[$etiqueta])) {
                        $elegidas[] = $mapa[$etiqueta];
                    }
                }
                return $elegidas;
            };
            $usadas = array_flip(array_merge($config['izquierda'], $config['derecha'], $config['ancho']));
            $izquierda = $tomar($config['izquierda']);
            $derecha = $tomar($config['derecha']);
            $ancho = $tomar($config['ancho']);
            foreach ($filas as $fila) {
                if (! isset($usadas[$fila['etiqueta']])) {
                    $ancho[] = $fila;
                }
            }
            $unaColumna = $derecha === [] && $izquierda !== [];
            if ($izquierda === [] && $derecha === []) {
                $izquierda = $ancho;
                $ancho = [];
                $unaColumna = true;
            }
        @endphp

        <table class="seccion">
            <tr class="seccion-head">
                <td class="icono">
                    <img src="data:image/svg+xml;base64,{{ base64_encode($iconos[$config['icono']] ?? $iconos['persona']) }}" alt="" width="16" height="16">
                </td>
                <td class="seccion-titulo">{{ $titulo }}</td>
            </tr>
        </table>

        @if ($unaColumna)
            <table class="fila fila-ancha">
                @foreach ($izquierda as $fila)
                    <tr>
                        <td class="etiqueta">{{ $fila['etiqueta'] }}</td>
                        <td class="valor">{!! nl2br(e($fila['valor'])) !!}</td>
                    </tr>
                @endforeach
            </table>
        @else
            <table class="columnas">
                <tr>
                    <td class="col-izq">
                        <table class="fila">
                            @foreach ($izquierda as $fila)
                                <tr>
                                    <td class="etiqueta">{{ $fila['etiqueta'] }}</td>
                                    <td class="valor">{!! nl2br(e($fila['valor'])) !!}</td>
                                </tr>
                            @endforeach
                        </table>
                    </td>
                    <td class="col-der">
                        <table class="fila">
                            @foreach ($derecha as $fila)
                                <tr>
                                    <td class="etiqueta">{{ $fila['etiqueta'] }}</td>
                                    <td class="valor">{!! nl2br(e($fila['valor'])) !!}</td>
                                </tr>
                            @endforeach
                        </table>
                    </td>
                </tr>
            </table>
        @endif

        @if ($ancho !== [] && ! $unaColumna)
            <table class="fila fila-ancha">
                @foreach ($ancho as $fila)
                    <tr>
                        <td class="etiqueta">{{ $fila['etiqueta'] }}</td>
                        <td class="valor">{!! nl2br(e($fila['valor'])) !!}</td>
                    </tr>
                @endforeach
            </table>
        @endif
    @endforeach
</div>
</body>
</html>
