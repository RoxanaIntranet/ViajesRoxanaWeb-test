<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Recorrido de la maleta</title>
<style>
@page { margin: 40px; }
body { font-family: DejaVu Sans, sans-serif; font-size: 12px; line-height: 1.6; color: #243047; }
.brand { color: #b4232a; font-weight: bold; font-size: 11px; }
h1 { font-size: 23px; margin: 10px 0 3px; color: #101828; }
.header { border-bottom: 2px solid #b4232a; padding-bottom: 16px; }
.muted { color: #667085; font-size: 11px; }
.point { border-left: 3px solid #16a34a; padding-left: 12px; margin-top: 16px; }
.footer { margin-top: 28px; border-top: 1px solid #ddd; padding-top: 10px; }
</style></head><body>
@php
    $registrados = $points->filter(fn ($point) => ($point['tracking_status'] ?? (($point['status'] ?? 'pending') === 'pending' ? 'upcoming' : 'completed')) === 'completed');
@endphp
<div class="header">
    <div class="brand">VIAJES ROXANA</div>
    <h1>Recorrido de la maleta</h1>
    <div>{{ $hijo->nombres }}</div>
    <div class="muted">{{ $group->nombre }}</div>
</div>
@forelse ($registrados as $checkpoint)
<div class="point">
    <strong>{{ $checkpoint['description'] ?: 'Aviso de la maleta' }}</strong>
    @if ($checkpoint['timestamp'])
        <div class="muted">{{ \Carbon\Carbon::parse($checkpoint['timestamp'])->timezone('America/Lima')->format('d/m/Y · H:i') }}</div>
    @endif
</div>
@empty
<p>El recorrido se actualizará durante el viaje.</p>
@endforelse
<div class="footer muted">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
