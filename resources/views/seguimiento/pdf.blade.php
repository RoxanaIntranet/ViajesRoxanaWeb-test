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
.summary { background: #fff1f2; padding: 14px 16px; margin: 20px 0 12px; }
.progress { height: 7px; background: #e5e7eb; margin-top: 10px; }
.progress-bar { height: 7px; background: #169b62; }
.warning { background: #fffbeb; border: 1px solid #f5d58a; color: #7a4a08; padding: 9px 12px; margin: 0 0 18px; }
.point { page-break-inside: avoid; border-left: 3px solid #cbd5e1; padding: 0 0 0 14px; margin: 0 0 18px; }
.point.completed { border-color: #169b62; }
.point.missed { border-color: #d59120; background: #fffbeb; padding-top: 8px; padding-bottom: 8px; }
.point.next { border-color: #b4232a; background: #fff1f2; padding-top: 8px; padding-bottom: 8px; }
.status { display: inline-block; border-radius: 10px; padding: 2px 7px; font-size: 9px; font-weight: bold; }
.status.completed { background: #e8f7ee; color: #13724a; }
.status.missed { background: #fef0c7; color: #854d0e; }
.status.next { background: #fee2e2; color: #b4232a; }
.status.upcoming { background: #eef0f3; color: #596579; }
.time { color: #596579; font-size: 10px; margin-top: 3px; }
.description { font-size: 13px; font-weight: bold; margin: 4px 0; }
.tc { font-size: 10px; color: #186447; }
.event-number { font-size: 9px; font-weight: bold; color: #667085; margin-top: 3px; }
.footer { font-size: 9px; color: #667085; border-top: 1px solid #ddd; padding-top: 12px; }
</style></head>
<body>
@php
    $completed = $points->where('tracking_status', 'completed')->count();
    $missed = $points->where('tracking_status', 'missed')->count();
    $next = $points->firstWhere('tracking_status', 'next');
    $total = $points->count();
    $progress = $total > 0 ? ($completed / $total) * 100 : 0;
    $statusLabels = [
        'completed' => 'Realizado',
        'missed' => 'Sin registro a tiempo',
        'next' => 'Siguiente evento',
        'upcoming' => 'Próximo',
    ];
@endphp
<div class="intro"><div class="brand">VIAJES ROXANA</div><h1>Seguimiento del viaje</h1><div>{{ $hijo->nombres }}</div></div>
<div class="summary"><strong>Reporte acumulado del viaje</strong><br>{{ $group['nombre'] }}<br>
{{ \Carbon\Carbon::parse($group['fecha_inicio'])->format('d/m/Y') }} al {{ \Carbon\Carbon::parse($group['fecha_fin'])->format('d/m/Y') }}<br>
<strong>{{ $completed }} de {{ $total }} eventos realizados</strong>
@if ($next)<br>Siguiente evento: {{ $next['description'] }}@endif
<div class="progress"><div class="progress-bar" style="width: {{ $progress }}%"></div></div></div>
@if ($missed > 0)<div class="warning"><strong>{{ $missed }} evento{{ $missed === 1 ? '' : 's' }} sin registro a tiempo.</strong> El recorrido continuó desde el siguiente evento pendiente.</div>@endif
@forelse ($points as $index => $point)
@php($trackingStatus = $point['tracking_status'] ?? ($point['status'] === 'completed' ? 'completed' : 'upcoming'))
<div class="point {{ $trackingStatus }}">
<span class="status {{ $trackingStatus }}">{{ $statusLabels[$trackingStatus] ?? 'Próximo' }}</span>
<div class="description">{{ $point['description'] ?: 'Punto de control registrado' }}</div>
<div class="time">@if ($point['timestamp']){{ \Carbon\Carbon::parse($point['timestamp'])->timezone('America/Lima')->format('d/m/Y · H:i') }}@elseif ($trackingStatus === 'missed')Se avanzó al siguiente evento sin registrar este escaneo.@else Pendiente de escaneo @endif</div>
@if ($point['verified_by'])<div class="tc">Verificado por su TC: {{ $point['verified_by'] }}</div>@endif
<div class="event-number">Evento {{ $index + 1 }} de {{ $total }}</div>
</div>
@empty <p>No hay eventos disponibles para este recorrido.</p> @endforelse
<div class="footer">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
