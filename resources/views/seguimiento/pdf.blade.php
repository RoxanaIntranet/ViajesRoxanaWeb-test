<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Seguimiento del viaje</title>
<style>
@page { margin: 42px 40px; }
body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #243047; line-height: 1.6; }
.brand { color: #b4232a; font-size: 12px; font-weight: bold; letter-spacing: 1px; }
h1 { font-size: 23px; color: #101828; margin: 10px 0 3px; }
.intro { padding-bottom: 18px; border-bottom: 2px solid #b4232a; }
.muted { color: #596579; }
.summary { background: #fff1f2; padding: 14px 16px; margin: 20px 0; }
.point { page-break-inside: avoid; border-left: 3px solid #b4232a; padding: 0 0 0 14px; margin: 0 0 21px; }
.time { color: #b4232a; font-size: 10px; }
.description { font-size: 13px; font-weight: bold; margin: 4px 0; }
.tc { font-size: 10px; color: #186447; }
.footer { font-size: 9px; color: #667085; border-top: 1px solid #ddd; padding-top: 12px; }
</style></head>
<body>
<div class="intro"><div class="brand">VIAJES ROXANA</div><h1>Seguimiento del viaje</h1><div>{{ $hijo->nombres }}</div></div>
<div class="summary"><strong>Reporte acumulado del viaje</strong><br>{{ $group['nombre'] }}<br>
{{ \Carbon\Carbon::parse($group['fecha_inicio'])->format('d/m/Y') }} al {{ \Carbon\Carbon::parse($group['fecha_fin'])->format('d/m/Y') }}<br>
{{ count($points) }} puntos de control · Del primero al último</div>
@forelse ($points as $point)
<div class="point">
<div class="time">{{ $point['timestamp'] ? \Carbon\Carbon::parse($point['timestamp'])->timezone('America/Lima')->format('d/m/Y · H:i') : 'Pendiente de escaneo' }}</div>
<div class="description">{{ $point['description'] ?: 'Punto de control registrado' }}</div>
@if ($point['verified_by'])<div class="tc">Verificado por su TC: {{ $point['verified_by'] }}</div>@endif
</div>
@empty <p>No hay puntos de control registrados.</p> @endforelse
<div class="footer">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
