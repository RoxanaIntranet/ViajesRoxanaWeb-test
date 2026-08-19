<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Ficha de equipaje</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            font-size: 9.5px;
            line-height: 1.35;
            color: #111827;
            background: #ffffff;
        }

        .page {
            padding: 14px 18px 10px;
        }

        .header {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }

        .header td {
            vertical-align: middle;
        }

        .logo-cell {
            width: 120px;
            padding-right: 10px;
        }

        .logo {
            max-width: 110px;
            max-height: 36px;
        }

        .header-text h1 {
            font-size: 14px;
            font-weight: bold;
            color: #111827;
        }

        .header-text p {
            font-size: 9px;
            color: #4b5563;
            margin-top: 2px;
        }

        .header-meta {
            text-align: right;
            font-size: 8px;
            color: #6b7280;
        }

        .divider {
            border: 0;
            border-top: 1px solid #d1d5db;
            margin: 0 0 8px;
        }

        .doc-title {
            font-size: 13px;
            font-weight: bold;
            color: #111827;
            margin-bottom: 2px;
        }

        .doc-subtitle {
            font-size: 9px;
            color: #4b5563;
            margin-bottom: 8px;
        }

        .panel {
            border: 1px solid #e5e7eb;
            margin-bottom: 8px;
            page-break-inside: avoid;
        }

        .panel-title {
            background: #f9fafb;
            border-bottom: 1px solid #e5e7eb;
            padding: 5px 8px;
            font-size: 10px;
            font-weight: bold;
            color: #111827;
        }

        .panel-body {
            padding: 6px 8px;
        }

        .cols {
            width: 100%;
            border-collapse: collapse;
        }

        .cols td {
            width: 50%;
            vertical-align: top;
            padding-right: 10px;
        }

        .info-grid {
            width: 100%;
            border-collapse: collapse;
        }

        .info-grid tr td {
            padding: 2px 0;
            vertical-align: top;
        }

        .info-label {
            width: 42%;
            color: #6b7280;
            font-size: 8.5px;
            padding-right: 6px;
        }

        .info-value {
            color: #111827;
            font-weight: bold;
            font-size: 9px;
        }

        .emergency-row {
            margin-top: 4px;
            padding-top: 4px;
            border-top: 1px dashed #e5e7eb;
            font-size: 8.5px;
            color: #374151;
        }

        .emergency-row strong {
            color: #111827;
        }

        .images-grid {
            width: 100%;
            border-collapse: separate;
            border-spacing: 4px;
        }

        .image-cell {
            width: 33%;
            text-align: center;
            vertical-align: top;
        }

        .image-wrapper {
            border: 1px solid #e5e7eb;
            background: #f9fafb;
            padding: 3px;
            height: 72px;
        }

        .equipaje-image {
            max-width: 100%;
            max-height: 64px;
        }

        .image-label {
            font-size: 7.5px;
            color: #6b7280;
            margin-top: 2px;
        }

        .no-images {
            text-align: center;
            color: #9ca3af;
            font-style: italic;
            padding: 8px;
            font-size: 8.5px;
        }

        .footer {
            margin-top: 6px;
            padding-top: 6px;
            border-top: 1px solid #e5e7eb;
            text-align: center;
            font-size: 7.5px;
            color: #9ca3af;
        }

        @page {
            margin: 8mm;
        }
    </style>
</head>
<body>
    <div class="page">
        <table class="header">
            <tr>
                <td class="logo-cell">
                    @if(!empty($logo_src))
                        <img src="{{ $logo_src }}" alt="Viajes Roxana" class="logo">
                    @else
                        <strong style="font-size: 11px;">Viajes Roxana</strong>
                    @endif
                </td>
                <td class="header-text">
                    <h1>Ficha de equipaje</h1>
                    <p>Documento de identificación pública</p>
                </td>
                <td class="header-meta">
                    Generado<br>{{ $fecha_generacion }}
                </td>
            </tr>
        </table>

        <hr class="divider">

        <div class="doc-title">{{ $ficha['equipaje']['tipo_maleta'] ?? 'Maleta registrada' }}</div>
        @if(!empty($ficha['equipaje']['num_etiqueta']))
            <div class="doc-subtitle">Etiqueta: {{ $ficha['equipaje']['num_etiqueta'] }}</div>
        @endif

        <div class="panel">
            <div class="panel-title">Información general</div>
            <div class="panel-body">
                <table class="cols">
                    <tr>
                        <td>
                            <table class="info-grid">
                                @if(!empty($ficha['participante']['nombre_completo']))
                                    <tr>
                                        <td class="info-label">Participante</td>
                                        <td class="info-value">{{ $ficha['participante']['nombre_completo'] }}</td>
                                    </tr>
                                @endif
                                @if(!empty($ficha['equipaje']['color']))
                                    <tr>
                                        <td class="info-label">Color</td>
                                        <td class="info-value">{{ $ficha['equipaje']['color'] }}</td>
                                    </tr>
                                @endif
                                @if(!empty($ficha['equipaje']['marca']))
                                    <tr>
                                        <td class="info-label">Marca</td>
                                        <td class="info-value">{{ $ficha['equipaje']['marca'] }}</td>
                                    </tr>
                                @endif
                                @if(!empty($ficha['equipaje']['lugar_registro']))
                                    <tr>
                                        <td class="info-label">Lugar de registro</td>
                                        <td class="info-value">{{ $ficha['equipaje']['lugar_registro'] }}</td>
                                    </tr>
                                @endif
                                @if(!empty($ficha['equipaje']['caracteristicas']))
                                    <tr>
                                        <td class="info-label">Características</td>
                                        <td class="info-value">{{ $ficha['equipaje']['caracteristicas'] }}</td>
                                    </tr>
                                @endif
                            </table>
                        </td>
                        <td>
                            @if(!empty($ficha['viaje']))
                                <table class="info-grid">
                                    @if(!empty($ficha['viaje']['grupo_nombre']))
                                        <tr>
                                            <td class="info-label">Institución</td>
                                            <td class="info-value">{{ $ficha['viaje']['grupo_nombre'] }}</td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['paquete_nombre']) || !empty($ficha['viaje']['paquete_destino']))
                                        <tr>
                                            <td class="info-label">Paquete</td>
                                            <td class="info-value">
                                                {{ trim(($ficha['viaje']['paquete_nombre'] ?? '') . (!empty($ficha['viaje']['paquete_destino']) ? ' – ' . $ficha['viaje']['paquete_destino'] : '')) }}
                                            </td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['fecha_inicio']) || !empty($ficha['viaje']['fecha_fin']))
                                        <tr>
                                            <td class="info-label">Fechas</td>
                                            <td class="info-value">
                                                @if(!empty($ficha['viaje']['fecha_inicio']) && !empty($ficha['viaje']['fecha_fin']))
                                                    {{ \Carbon\Carbon::parse($ficha['viaje']['fecha_inicio'])->locale('es')->isoFormat('D MMM YYYY') }}
                                                    –
                                                    {{ \Carbon\Carbon::parse($ficha['viaje']['fecha_fin'])->locale('es')->isoFormat('D MMM YYYY') }}
                                                @elseif(!empty($ficha['viaje']['fecha_inicio']))
                                                    {{ \Carbon\Carbon::parse($ficha['viaje']['fecha_inicio'])->locale('es')->isoFormat('D MMM YYYY') }}
                                                @else
                                                    {{ \Carbon\Carbon::parse($ficha['viaje']['fecha_fin'])->locale('es')->isoFormat('D MMM YYYY') }}
                                                @endif
                                            </td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['aerolinea']) || !empty($ficha['viaje']['codigo_vuelo']))
                                        <tr>
                                            <td class="info-label">Vuelo</td>
                                            <td class="info-value">
                                                {{ trim(($ficha['viaje']['aerolinea'] ?? '') . (!empty($ficha['viaje']['codigo_vuelo']) ? ' - ' . $ficha['viaje']['codigo_vuelo'] : '')) }}
                                            </td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['subgrupo_nombre']))
                                        <tr>
                                            <td class="info-label">Subgrupo</td>
                                            <td class="info-value">{{ $ficha['viaje']['subgrupo_nombre'] }}</td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['coordinador_nombre']))
                                        <tr>
                                            <td class="info-label">Coordinador</td>
                                            <td class="info-value">{{ $ficha['viaje']['coordinador_nombre'] }}</td>
                                        </tr>
                                    @endif
                                    @if(!empty($ficha['viaje']['coordinador_telefono']))
                                        <tr>
                                            <td class="info-label">Tel. coordinador</td>
                                            <td class="info-value">{{ $ficha['viaje']['coordinador_telefono'] }}</td>
                                        </tr>
                                    @endif
                                </table>
                            @endif
                        </td>
                    </tr>
                </table>

                @if(!empty($ficha['participante']['telefonos_emergencia']))
                    <div class="emergency-row">
                        <strong>Teléfonos de emergencia:</strong>
                        {{ implode(' · ', $ficha['participante']['telefonos_emergencia']) }}
                    </div>
                @endif
            </div>
        </div>

        <div class="panel">
            <div class="panel-title">Imágenes de referencia</div>
            <div class="panel-body">
                @if(count($imagenes_pdf) > 0)
                    <table class="images-grid">
                        <tr>
                            @foreach($imagenes_pdf as $imagen)
                                <td class="image-cell">
                                    <div class="image-wrapper">
                                        <img src="{{ $imagen['src'] }}" alt="{{ $imagen['label'] }}" class="equipaje-image">
                                    </div>
                                    <div class="image-label">{{ $imagen['label'] }}</div>
                                </td>
                            @endforeach
                        </tr>
                    </table>
                @elseif($tiene_imagenes_registradas && !$soporta_imagenes)
                    <div class="no-images">
                        Hay {{ count($ficha['equipaje']['imagenes'] ?? []) }} imagen(es) registrada(s).
                        Consulte la ficha web para verlas.
                    </div>
                @else
                    <div class="no-images">No hay imágenes registradas para esta maleta.</div>
                @endif
            </div>
        </div>

        <div class="footer">
            Viajes Roxana · Sistema de gestión de equipajes
        </div>
    </div>
</body>
</html>
