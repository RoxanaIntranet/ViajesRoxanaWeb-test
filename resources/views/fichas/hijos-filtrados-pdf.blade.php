<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Informe de salud y nutrición</title>
    <style>
        @page { size: A4 landscape; margin: 18mm 16mm; }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 10px;
            line-height: 1.25;
            color: #111111;
        }

        .nueva-hoja { page-break-before: always; }

        .cabecera { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        .cabecera td { vertical-align: bottom; border: 0; }
        .logo { height: 22px; }
        .titulo { text-align: right; font-size: 11px; font-weight: normal; letter-spacing: 0.4px; }
        .fecha { margin-top: 2px; color: #6b7280; font-size: 9px; }

        .subgrupo {
            font-size: 13px;
            font-weight: bold;
            padding-bottom: 2px;
            border-bottom: 0.6pt solid #111111;
        }
        .meta { margin: 2px 0 5px; color: #6b7280; font-size: 9px; }

        table.lista { width: 100%; border-collapse: collapse; table-layout: fixed; }
        table.lista th, table.lista td {
            border: 0.4pt solid #d4d4d4;
            padding: 2px 4px;
            vertical-align: top;
            word-wrap: break-word;
            font-size: 10px;
            font-weight: normal;
        }
        table.lista thead { display: table-header-group; }
        table.lista tr { page-break-inside: avoid; }
        table.lista th {
            border-color: #111111;
            font-size: 9px;
            font-weight: bold;
            text-align: center;
            padding: 2px 3px;
        }
        .bloque { letter-spacing: 0.4px; text-transform: uppercase; }

        table.lista th.num,
        table.lista td.num {
            width: 22px;
            text-align: center;
            color: #6b7280;
            padding-left: 1px;
            padding-right: 1px;
        }
        .alumno { width: 18%; }
        .doc { color: #4b5563; font-size: 9px; }
        .sangre { width: 6%; text-align: center; }
        .dato { font-weight: bold; }
        .sin { text-align: center; color: #9ca3af; }
        .vacio { margin-top: 18px; color: #6b7280; font-size: 10px; }
    </style>
</head>
<body>

@php
    $celda = function (?string $valor, bool $marcar = false): string {
        $texto = $valor === null || $valor === '' ? '—' : $valor;
        $clase = $marcar && ! in_array($texto, ['No', '—', 'No indicado'], true) ? ' class="dato"' : '';

        return '<td'.$clase.'>'.nl2br(e($texto)).'</td>';
    };
@endphp

@if ($secciones->isEmpty())
    <p class="vacio">No hay alumnos con los filtros seleccionados.</p>
@else
    @foreach ($secciones as $seccion)
        <div class="{{ $loop->first ? '' : 'nueva-hoja' }}">
            <table class="cabecera" cellpadding="0" cellspacing="0">
                <tr>
                    <td>
                        @if ($logoSrc)
                            <img src="{{ $logoSrc }}" alt="Viajes Roxana" class="logo">
                        @endif
                    </td>
                    <td class="titulo">
                        Informe de salud y nutrición
                        <div class="fecha">{{ $total }} {{ $total === 1 ? 'alumno' : 'alumnos' }} · {{ $generadoEn }}</div>
                    </td>
                </tr>
            </table>

            <div class="subgrupo">{{ $seccion['titulo'] }}</div>
            <p class="meta">
                @if ($seccion['grupo'] !== '')
                    {{ $seccion['grupo'] }} ·
                @endif
                {{ count($seccion['alumnos']) }} {{ count($seccion['alumnos']) === 1 ? 'alumno' : 'alumnos' }}
            </p>

            <table class="lista" cellpadding="0" cellspacing="0">
                <thead>
                    <tr>
                        <th rowspan="2" class="num">N°</th>
                        <th rowspan="2">Alumno</th>
                        <th colspan="5" class="bloque">Salud</th>
                        <th colspan="4" class="bloque">Nutrición</th>
                    </tr>
                    <tr>
                        <th>Sangre</th>
                        <th>Alergia médica</th>
                        <th>Enfermedad</th>
                        <th>Medicamento</th>
                        <th>Notas</th>
                        <th>Dieta</th>
                        <th>Alergia alim.</th>
                        <th>Indicación</th>
                        <th>Evitar</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($seccion['alumnos'] as $alumno)
                        <tr>
                            <td class="num">{{ $loop->iteration }}</td>
                            <td class="alumno">
                                {{ $alumno['nombre'] }}
                                <div class="doc">{{ $alumno['documentoEtiqueta'] }} {{ $alumno['documento'] }}</div>
                            </td>
                            @if ($alumno['medica']['registrada'])
                                <td class="sangre">{{ $alumno['medica']['sangre'] }}</td>
                                {!! $celda($alumno['medica']['alergia'], true) !!}
                                {!! $celda($alumno['medica']['enfermedad'], true) !!}
                                {!! $celda($alumno['medica']['medicamento'], true) !!}
                                {!! $celda($alumno['medica']['notas'], true) !!}
                            @else
                                <td colspan="5" class="sin">Sin ficha</td>
                            @endif
                            @if ($alumno['nutricion']['registrada'])
                                {!! $celda($alumno['nutricion']['dieta']) !!}
                                {!! $celda($alumno['nutricion']['alergia'], true) !!}
                                {!! $celda($alumno['nutricion']['indicacion'], true) !!}
                                {!! $celda($alumno['nutricion']['evitar'], true) !!}
                            @else
                                <td colspan="4" class="sin">Sin ficha</td>
                            @endif
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endforeach
@endif
</body>
</html>
