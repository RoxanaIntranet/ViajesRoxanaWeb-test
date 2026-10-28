<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Mapa GPS</title>
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
    <style>
        html, body, #map { width: 100%; height: 100%; margin: 0; }
        .gps-marker {
            display: grid;
            width: 44px;
            height: 44px;
            place-items: center;
            border: 3px solid #fff;
            border-radius: 50% 50% 50% 0;
            background: #be252a;
            box-shadow: 0 2px 10px rgba(0, 0, 0, .35);
            color: #fff;
            font-size: 23px;
            line-height: 1;
            transform: rotate(-45deg);
        }
        .gps-marker span { transform: rotate(45deg); }
    </style>
</head>
<body>
    <div id="map" aria-label="Mapa GPS"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
    <script>
        const latitude = {{ $gps->latitud }};
        const longitude = {{ $gps->longitud }};
        const icon = @json(\App\Models\GpsManual::ICONOS[$gps->icono] ?? '📍');
        const map = L.map('map', { zoomControl: true }).setView([latitude, longitude], 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors',
        }).addTo(map);
        const markerIcon = L.divIcon({
            className: '',
            html: `<div class="gps-marker"><span>${icon}</span></div>`,
            iconSize: [44, 44],
            iconAnchor: [22, 39],
        });
        L.marker([latitude, longitude], { icon: markerIcon }).addTo(map);
    </script>
</body>
</html>
