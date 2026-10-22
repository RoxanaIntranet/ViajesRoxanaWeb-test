<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Seguimiento del equipaje</title>
<style>
@page { margin: 40px; }
body { font-family: DejaVu Sans, sans-serif; font-size: 12px; line-height: 1.6; color: #243047; }
.brand { color: #b4232a; font-weight: bold; font-size: 11px; }
h1 { font-size: 23px; margin: 10px 0 3px; color: #101828; }
.header { border-bottom: 2px solid #b4232a; padding-bottom: 16px; }
.bag { margin-top: 24px; padding: 16px; background: #faf8f8; page-break-inside: avoid; }
h2 { font-size: 16px; margin: 0 0 15px; }
.point { border-left: 3px solid #cbd5e1; padding-left: 12px; margin-top: 14px; }
.completed { border-color: #16a34a; }
.missed { border-color: #d97706; }
.next { border-color: #b4232a; background: #fff1f2; padding: 10px 12px; }
.status { font-size: 9px; font-weight: bold; }
.completed .status { color: #15803d; }
.missed .status { color: #b45309; }
.next .status { color: #b4232a; }
.muted { color: #667085; font-size: 10px; }
.footer { margin-top: 28px; border-top: 1px solid #ddd; padding-top: 10px; }
</style></head><body>
<div class="header"><div class="brand">VIAJES ROXANA</div><h1>Recorrido de mi maleta</h1><div>{{ $hijo->nombres }}</div><div class="muted">{{ $group->nombre }} · Reporte acumulado al {{ now('America/Lima')->format('d/m/Y') }}</div></div>
@foreach ($hijo->equipajes as $bag)
<section class="bag">
<h2>{{ (int) $bag->tip_maleta === \App\Models\Equipaje::TIPO_BODEGA ? 'Maleta de bodega' : 'Maleta de cabina' }}</h2>
@forelse ($points as $index => $checkpoint)
@php
    $trackingStatus = $checkpoint['tracking_status'] ?? (($checkpoint['status'] ?? 'pending') === 'pending' ? 'upcoming' : 'completed');
    $label = match ($trackingStatus) {
        'completed' => 'Realizado',
        'missed' => 'Sin registro a tiempo',
        'next' => 'Siguiente evento',
        default => 'Próximo',
    };
@endphp
<div class="point {{ $trackingStatus }}"><strong>{{ $checkpoint['description'] }}</strong><div class="status">{{ $label }}</div><div class="muted">{{ $checkpoint['timestamp'] ? \Carbon\Carbon::parse($checkpoint['timestamp'])->timezone('America/Lima')->format('d/m/Y H:i') : ($trackingStatus === 'missed' ? 'Se avanzó al siguiente evento sin registrar este escaneo.' : 'Pendiente de escaneo') }}</div><div class="muted">Evento {{ $index + 1 }} de {{ count($points) }}</div></div>
@empty
<p>Todavía no hay puntos de control registrados.</p>
@endforelse
</section>
@endforeach
<div class="footer muted">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
