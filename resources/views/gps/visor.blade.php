<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Mapa GPS</title>
    <style>
        html, body, iframe { width: 100%; height: 100%; margin: 0; border: 0; }
        body { overflow: hidden; background: #fff; }
    </style>
</head>
<body>
    <iframe src="{{ $visor->url_origen }}" title="Mapa GPS" allow="geolocation" referrerpolicy="no-referrer"></iframe>
</body>
</html>
