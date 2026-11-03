<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Comprobante {{ $codigo }}</title>
    <style>
        @page { margin: 0; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 12px;
            line-height: 1.5;
            color: #1f2937;
            padding: 16mm 14mm;
        }
        .logo { height: 42px; }
        h1 { font-size: 20px; color: #9b1c1c; margin: 12px 0 4px; }
        .codigo { color: #6b7280; font-size: 11px; margin-bottom: 14px; }
        .respuesta {
            margin: 0 0 16px;
            padding: 10px 12px;
            background: #fff7f7;
            border: 1px solid #f2d3d2;
            font-size: 16px;
            font-weight: bold;
        }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
        td { vertical-align: top; padding: 3px 8px 3px 0; }
        td.etiqueta { width: 32%; color: #6b7280; }
        h2 { font-size: 13px; margin: 0 0 6px; color: #111827; }
        .texto {
            margin-bottom: 14px;
            padding: 10px 12px;
            background: #f8fafc;
            border: 1px solid #e5e7eb;
        }
        .nota { margin-top: 16px; font-size: 10px; color: #4b5563; }
    </style>
</head>
<body>
    @if($logoSrc)
        <img class="logo" src="{{ $logoSrc }}" alt="Viajes Roxana">
    @endif
    <h1>{{ $titulo }}</h1>
    <p class="codigo">Comprobante {{ $codigo }} · {{ $confirmadoEn }}</p>
    <p class="respuesta">{{ $respuesta }}</p>

    <table>
        <tr><td class="etiqueta">Estudiante</td><td>{{ $alumno }}</td></tr>
        <tr><td class="etiqueta">Documento</td><td>{{ $documento }}</td></tr>
        <tr><td class="etiqueta">Quién respondió</td><td>{{ $padre }}{{ $parentesco ? ' ('.$parentesco.')' : '' }}</td></tr>
        <tr><td class="etiqueta">Versión</td><td>{{ $version }}</td></tr>
    </table>

    <h2>Texto que leyó</h2>
    <div class="texto">{!! nl2br(e($detalle)) !!}</div>

    @if($si_no_autoriza)
        <h2>Si no autoriza</h2>
        <div class="texto">{{ $si_no_autoriza }}</div>
    @endif

    <p class="nota">
        Este comprobante guarda el texto que la persona leyó al responder.
        Si ese texto cambia, se pide una autorización nueva. La respuesta anterior no cubre el texto nuevo.
    </p>
</body>
</html>
