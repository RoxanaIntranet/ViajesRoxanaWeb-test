<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Reporte de Equipajes</title>
    <style>
        * { box-sizing: border-box; margin: 3; padding:3; }

        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            font-size: 11px;
            line-height: 1.35;
            color: #1f2937;
            background: #ffffff;
        }

        .page {
            padding: 4px 2px;
        }

        .header {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
        }

        .header td {
            vertical-align: middle;
        }

        .logo {
            width: 36px;
            height: 36px;
        }

        .header-text {
            padding-left: 8px;
        }

        .header-text h1 {
            font-size: 16px;
            font-weight: bold;
            color: #111827;
            letter-spacing: -0.2px;
        }

        .header-text p {
            font-size: 10px;
            color: #6b7280;
            margin-top: 1px;
        }

        .header-meta {
            text-align: right;
            font-size: 10px;
            color: #6b7280;
            line-height: 1.45;
        }

        .header-meta strong {
            color: #111827;
        }

        .divider {
            border: 0;
            border-top: 2px solid #E53935;
            margin: 0 0 10px;
        }

        .hijo-section {
            margin-bottom: 10px;
            page-break-inside: avoid;
        }

        .hijo-header {
            width: 100%;
            border-collapse: collapse;
            background: #fff5f5;
            border: 1px solid #fecaca;
            margin-bottom: 6px;
        }

        .hijo-header td {
            padding: 5px 8px;
            vertical-align: middle;
        }

        .hijo-name {
            font-size: 13px;
            font-weight: bold;
            color: #111827;
        }

        .hijo-doc {
            font-size: 10px;
            color: #6b7280;
        }

        .hijo-count {
            text-align: right;
            font-size: 10px;
            color: #E53935;
            font-weight: bold;
            white-space: nowrap;
        }

        .maleta {
            border: 1px solid #e5e7eb;
            margin-bottom: 6px;
            page-break-inside: avoid;
        }

        .maleta-title {
            width: 100%;
            border-collapse: collapse;
            background: #fafafa;
            border-bottom: 1px solid #e5e7eb;
        }

        .maleta-title td {
            padding: 4px 8px;
            vertical-align: middle;
        }

        .maleta-tipo {
            font-size: 12px;
            font-weight: bold;
            color: #111827;
        }

        .maleta-date {
            text-align: right;
            font-size: 9px;
            color: #9ca3af;
            white-space: nowrap;
        }

        .maleta-body {
            padding: 6px 8px 7px;
        }

        .info-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 5px;
        }

        .info-grid td {
            width: 33.33%;
            vertical-align: top;
            padding: 0 8px 3px 0;
        }

        .info-label {
            display: block;
            font-size: 8.5px;
            color: #9ca3af;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            margin-bottom: 1px;
        }

        .info-value {
            font-size: 11px;
            color: #111827;
            font-weight: bold;
        }

        .caracteristicas {
            font-size: 10px;
            color: #374151;
            padding: 4px 0 5px;
            border-top: 1px solid #f3f4f6;
        }

        .caracteristicas span {
            color: #9ca3af;
            font-size: 8.5px;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }

        .images {
            width: 100%;
            border-collapse: collapse;
        }

        .images td {
            width: 33.33%;
            text-align: center;
            vertical-align: top;
            padding: 2px 3px 0 0;
        }

        .thumb img {
            max-width: 100%;
            max-height: 58px;
        }

        .image-label {
            font-size: 9px;
            color: #9ca3af;
            margin-top: 2px;
        }

        .no-equipajes,
        .no-images {
            text-align: center;
            color: #9ca3af;
            font-size: 10px;
            padding: 6px;
        }

        .footer {
            margin-top: 8px;
            padding-top: 6px;
            border-top: 1px solid #e5e7eb;
            text-align: center;
            font-size: 9px;
            color: #9ca3af;
        }

        @page {
            margin: 8mm;
        }
    </style>
</head>
<body>
    @php
        $logoPath = public_path('imgs/logo-viajesroxana-min.png');
        $logoSrc = null;
        if (is_file($logoPath)) {
            $logoInfo = @getimagesize($logoPath);
            $logoMime = $logoInfo['mime'] ?? 'image/png';
            $logoSrc = 'data:' . $logoMime . ';base64,' . base64_encode(file_get_contents($logoPath));
        }

        $lugarLabels = [
            'aeropuerto' => 'Aeropuerto',
            'casa' => 'Casa',
            'colegio' => 'Colegio',
        ];

        // DomPDF usa GD. Un WebP sin imagecreatefromwebp tira el PDF entero.
        $imagenParaPdf = function (?string $path): ?string {
            if (!$path) {
                return null;
            }

            $imagePath = public_path(ltrim($path, '/'));
            if (!is_file($imagePath)) {
                return null;
            }

            $imageInfo = @getimagesize($imagePath);
            $mime = $imageInfo['mime'] ?? '';
            $isWebp = $mime === 'image/webp' || str_ends_with(strtolower($imagePath), '.webp');

            if ($isWebp) {
                if (function_exists('imagecreatefromwebp')) {
                    $gd = @imagecreatefromwebp($imagePath);
                    if ($gd) {
                        ob_start();
                        imagejpeg($gd, null, 82);
                        imagedestroy($gd);

                        return 'data:image/jpeg;base64,' . base64_encode(ob_get_clean());
                    }
                }

                if (class_exists(\Imagick::class)) {
                    try {
                        $imagick = new \Imagick($imagePath);
                        $imagick->setImageFormat('jpeg');
                        $imagick->setImageCompressionQuality(82);
                        $blob = $imagick->getImageBlob();
                        $imagick->clear();

                        return 'data:image/jpeg;base64,' . base64_encode($blob);
                    } catch (\Throwable $e) {
                        return null;
                    }
                }

                return null;
            }

            if (!in_array($mime, ['image/jpeg', 'image/png', 'image/gif'], true)) {
                return null;
            }

            return 'data:' . $mime . ';base64,' . base64_encode(file_get_contents($imagePath));
        };
    @endphp

    <div class="page">
        <table class="header">
            <tr>
                <td style="width: 44px;">
                    @if($logoSrc)
                        <img src="{{ $logoSrc }}" alt="Viajes Roxana" class="logo">
                    @endif
                </td>
                <td class="header-text">
                    <h1>Reporte de equipaje</h1>
                    <p>Viajes Roxana</p>
                </td>
                <td class="header-meta">
                    <strong>{{ $user->name }}</strong><br>
                    @if($selectedHijo)
                        {{ $selectedHijo->nombres }} {{ $selectedHijo->apellidos }}<br>
                    @endif
                    {{ $fecha_generacion }}
                </td>
            </tr>
        </table>

        <hr class="divider">

        @foreach($hijos as $hijo)
            <div class="hijo-section">
                <table class="hijo-header">
                    <tr>
                        <td>
                            <div class="hijo-name">{{ $hijo->nombres }} {{ $hijo->apellidos }}</div>
                            <div class="hijo-doc">Doc. {{ $hijo->doc_numero }}</div>
                        </td>
                        <td class="hijo-count">
                            {{ $hijo->equipajes->count() }}
                            {{ $hijo->equipajes->count() === 1 ? 'maleta' : 'maletas' }}
                        </td>
                    </tr>
                </table>

                @forelse($hijo->equipajes as $equipaje)
                    @php
                        $fotos = [];
                        if ($equipaje->images) $fotos[] = ['path' => $equipaje->images, 'label' => 'Frontal'];
                        if ($equipaje->images1) $fotos[] = ['path' => $equipaje->images1, 'label' => 'Lateral'];
                        if ($equipaje->images2) $fotos[] = ['path' => $equipaje->images2, 'label' => 'Cierre'];
                        $lugar = $lugarLabels[$equipaje->lugar_regis] ?? $equipaje->lugar_regis;
                        $datos = array_values(array_filter([
                            $equipaje->num_etiqueta ? ['Etiqueta', $equipaje->num_etiqueta] : null,
                            $equipaje->color ? ['Color', $equipaje->color] : null,
                            $equipaje->marca ? ['Marca', $equipaje->marca] : null,
                            $lugar ? ['Lugar', $lugar] : null,
                            $equipaje->peso ? ['Peso', $equipaje->peso . ' kg'] : null,
                        ]));
                    @endphp

                    <div class="maleta">
                        <table class="maleta-title">
                            <tr>
                                <td class="maleta-tipo">{{ $equipaje->tip_maleta ?: 'Maleta registrada' }}</td>
                                <td class="maleta-date">
                                    {{ $equipaje->created_at->format('d/m/Y H:i') }}
                                    @if($equipaje->updated_at->format('Y-m-d H:i') !== $equipaje->created_at->format('Y-m-d H:i'))
                                        · act. {{ $equipaje->updated_at->format('d/m/Y H:i') }}
                                    @endif
                                </td>
                            </tr>
                        </table>

                        <div class="maleta-body">
                            @if(count($datos) > 0)
                                <table class="info-grid">
                                    @foreach(array_chunk($datos, 3) as $fila)
                                        <tr>
                                            @foreach($fila as $dato)
                                                <td>
                                                    <span class="info-label">{{ $dato[0] }}</span>
                                                    <span class="info-value">{{ $dato[1] }}</span>
                                                </td>
                                            @endforeach
                                            @for($i = count($fila); $i < 3; $i++)
                                                <td></td>
                                            @endfor
                                        </tr>
                                    @endforeach
                                </table>
                            @endif

                            @if($equipaje->caracteristicas)
                                <div class="caracteristicas">
                                    <span>Características</span><br>
                                    {{ $equipaje->caracteristicas }}
                                </div>
                            @endif

                            @if(count($fotos) > 0)
                                <table class="images">
                                    <tr>
                                        @foreach($fotos as $foto)
                                            @php $src = $imagenParaPdf($foto['path']); @endphp
                                            <td>
                                                @if($src)
                                                    <div class="thumb">
                                                        <img src="{{ $src }}" alt="{{ $foto['label'] }}">
                                                    </div>
                                                @endif
                                                <div class="image-label">{{ $foto['label'] }}</div>
                                            </td>
                                        @endforeach
                                    </tr>
                                </table>
                            @else
                                <div class="no-images">Sin fotografías</div>
                            @endif
                        </div>
                    </div>
                @empty
                    <div class="no-equipajes">Sin maletas registradas</div>
                @endforelse
            </div>
        @endforeach

        <div class="footer">
            Viajes Roxana · {{ $fecha_generacion }}
        </div>
    </div>
</body>
</html>
