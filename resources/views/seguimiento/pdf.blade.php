<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Recorrido del viaje</title>
<style>
@page { margin: 42px 40px; }
body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #243047; line-height: 1.6; }
.brand { color: #b4232a; font-size: 12px; font-weight: bold; letter-spacing: 1px; }
h1 { font-size: 23px; color: #101828; margin: 10px 0 3px; }
.intro { padding-bottom: 18px; border-bottom: 2px solid #b4232a; }
.muted { color: #596579; }
.point { page-break-inside: avoid; border-left: 3px solid #169b62; padding: 0 0 0 14px; margin: 18px 0 0; }
.description { font-size: 14px; font-weight: bold; margin: 0; }
.time { color: #596579; font-size: 11px; margin-top: 2px; }
.footer { font-size: 9px; color: #667085; border-top: 1px solid #ddd; padding-top: 12px; margin-top: 28px; }
</style></head>
<body>
@php
    $registrados = $points->filter(fn ($point) => ($point['tracking_status'] ?? ($point['status'] === 'completed' ? 'completed' : 'upcoming')) === 'completed');
@endphp
<div class="intro">
    <div class="brand">VIAJES ROXANA</div>
    <h1>Recorrido del viaje</h1>
    <div>{{ $hijo->nombres }}</div>
    <div class="muted">{{ $group['nombre'] }} · {{ \Carbon\Carbon::parse($group['fecha_inicio'])->format('d/m/Y') }} al {{ \Carbon\Carbon::parse($group['fecha_fin'])->format('d/m/Y') }}</div>
</div>
@forelse ($registrados as $point)
<div class="point">
    <div class="description">{{ $point['description'] ?: 'Aviso del viaje' }}</div>
    @if ($point['timestamp'])
        <div class="time">{{ \Carbon\Carbon::parse($point['timestamp'])->timezone('America/Lima')->format('d/m/Y · H:i') }}</div>
    @endif
</div>
@empty
<p>El recorrido se actualizará durante el viaje.</p>
@endforelse
<div class="footer">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
