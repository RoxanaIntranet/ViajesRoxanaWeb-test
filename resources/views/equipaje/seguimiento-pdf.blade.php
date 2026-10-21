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
.point { border-left: 3px solid #b4232a; padding-left: 12px; margin-top: 14px; }
.pending { border-color: #cbd5e1; }
.muted { color: #667085; font-size: 10px; }
.footer { margin-top: 28px; border-top: 1px solid #ddd; padding-top: 10px; }
</style></head><body>
<div class="header"><div class="brand">VIAJES ROXANA</div><h1>Recorrido de mi maleta</h1><div>{{ $hijo->nombres }}</div></div>
@foreach ($hijo->equipajes as $bag)
<section class="bag">
<h2>{{ $bag->tip_maleta === 'Maleta de 23 kg' ? 'Maleta de bodega' : 'Maleta de cabina' }}</h2>
@foreach (['Maleta recibida y verificada', 'Maleta entregada en el counter', 'Maleta recogida en Punta Cana', 'Maleta en camino con '.$hijo->nombres] as $checkpoint)
<div class="point"><strong>{{ $checkpoint }}</strong><div class="muted">Por confirmar</div></div>
@endforeach
</section>
@endforeach
<div class="footer muted">Horas en horario de Perú. Reporte generado el {{ now('America/Lima')->format('d/m/Y · H:i') }}.</div>
</body></html>
