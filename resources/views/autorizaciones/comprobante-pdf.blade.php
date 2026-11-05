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
        .texto p { margin: 0 0 8px; }
        .texto h2 { font-size: 16px; margin: 10px 0 4px; }
        .texto h3 { font-size: 14px; margin: 8px 0 4px; }
        .texto ul, .texto ol { margin: 0 0 8px 18px; }
        .texto li { margin: 0 0 3px; }
        .nota { margin-top: 16px; font-size: 10px; color: #4b5563; }
        .huella { margin-top: 6px; font-size: 9px; color: #6b7280; word-break: break-all; }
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
        <tr><td class="etiqueta">Apoderado</td><td>{{ $padre }}{{ $parentesco ? ' ('.$parentesco.')' : '' }}</td></tr>
        <tr><td class="etiqueta">Versión</td><td>{{ $version }}</td></tr>
        @if(!empty($canal))
            <tr><td class="etiqueta">Código enviado por</td><td>{{ $canal === 'whatsapp' ? 'WhatsApp' : 'Correo' }}</td></tr>
        @endif
        @if(!empty($ip))
            <tr><td class="etiqueta">IP</td><td>{{ $ip }}</td></tr>
        @endif
    </table>

    @if(!empty($declaracion))
        <h2>Declaración</h2>
        <div class="texto">
            <p>{{ $declaracion }}</p>
            <p>Marcó: {{ $casilla ?? 'He leído las condiciones de la actividad.' }}</p>
        </div>
    @endif

    <h2>Texto que leyó</h2>
    <div class="texto">{!! \App\Services\AutorizacionTexto::htmlParaMostrar($detalle ?? '') !!}</div>

    @if($si_no_autoriza)
        <h2>{{ $prefijo_si_no ?? 'Si no autorizas' }}</h2>
        <div class="texto">{{ $si_no_autoriza }}</div>
    @endif

    @if(!empty($anexo_sha256))
        <h2>Documento que abrió</h2>
        <div class="texto">
            <p>{{ $anexo_nombre ?: 'documento.pdf' }}</p>
            @if(!empty($anexo_visto_en))
                <p>Lo abrió el {{ $anexo_visto_en }}.</p>
            @endif
        </div>
        <p class="huella">Huella del documento: {{ $anexo_sha256 }}</p>
    @endif

    <p class="nota">
        Este comprobante guarda el texto y el formato que la persona vio al responder.
        Si ese texto cambia, aunque solo sea una negrita o un título, se pide una respuesta nueva.
        Si había un documento, también queda la huella de ese archivo. Cambiar el archivo pide otra respuesta.
        La respuesta anterior no cubre el texto ni el documento nuevos.
    </p>
    @if(!empty($huella))
        <p class="huella">Huella del texto: {{ $huella }}</p>
    @endif
</body>
</html>
