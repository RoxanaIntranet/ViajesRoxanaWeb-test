<?php

namespace App\Services;

use App\Models\Grupo;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GpsService
{
    private function key(): string
    {
        return 'gps:'.hash('sha256', json_encode(config('gps')));
    }

    private function hash(): string
    {
        if (filled(config('gps.api_hash'))) {
            return config('gps.api_hash');
        }
        if (!filled(config('gps.email')) || !filled(config('gps.password'))) {
            throw new RuntimeException('Falta configurar GPS_API_HASH o las credenciales GPS.');
        }
        return Cache::remember($this->key().':auth', 1800, function () {
            $response = Http::acceptJson()->asForm()->connectTimeout(5)->timeout(15)
                ->post(rtrim(config('gps.base_url'), '/').'/api/login', [
                    'email' => config('gps.email'), 'password' => config('gps.password'),
                ]);
            $hash = $response->json('user_api_hash');
            if (!$response->successful() || !$hash) {
                throw new RuntimeException('No se pudo autenticar con la plataforma GPS.');
            }
            return $hash;
        });
    }

    public function devices(): array
    {
        return Cache::remember($this->key().':devices', 15, function () {
            $devices = [];
            $hash = $this->hash();
            for ($page = 1; $page <= 100; $page++) {
                $response = Http::acceptJson()->connectTimeout(5)->timeout(15)
                    ->get(rtrim(config('gps.base_url'), '/').'/api/get_devices', [
                        'user_api_hash' => $hash, 'lang' => 'es', 'page' => $page,
                    ]);
                if (!$response->successful() || in_array($response->json('status'), [0, '0', false], true)) {
                    Cache::forget($this->key().':auth');
                    throw new RuntimeException('No se pudo consultar la plataforma GPS.');
                }
                $body = $response->json();
                if (!is_array($body)) throw new RuntimeException('Respuesta GPS no válida.');
                $devices = array_merge($devices, $this->normalize($body));
                $last = (int) data_get($body, 'items.last_page', data_get($body, 'last_page', 1));
                if ($page >= $last) break;
                if ($page === 100) throw new RuntimeException('La lista GPS excede el límite de páginas.');
            }
            return collect($devices)->unique('id')->values()->all();
        });
    }

    public function normalize(array $payload): array
    {
        $result = [];
        $visit = function (array $node) use (&$visit, &$result) {
            if (isset($node['id']) && (array_key_exists('lat', $node) || isset($node['device_data']) || (isset($node['name']) && !isset($node['items'])))) {
                if (isset($node['active']) && !$node['active']) return;
                $lat = $node['lat'] ?? data_get($node, 'device_data.traccar.latitude');
                $lng = $node['lng'] ?? data_get($node, 'device_data.traccar.longitude');
                $valid = is_numeric($lat) && is_numeric($lng) && abs((float) $lat) <= 90 && abs((float) $lng) <= 180;
                $time = $node['timestamp'] ?? data_get($node, 'device_data.traccar.time') ?? $node['time'] ?? null;
                try {
                    $timestamp = $time ? (is_numeric($time) ? Carbon::createFromTimestampUTC((int) $time) : Carbon::parse($time, config('gps.timezone')))->toISOString() : null;
                } catch (\Throwable) { $timestamp = null; }
                $result[] = [
                    'id' => (int) $node['id'], 'name' => (string) ($node['name'] ?? data_get($node, 'device_data.name', '')),
                    'lat' => $valid ? (float) $lat : null, 'lng' => $valid ? (float) $lng : null,
                    'status' => $node['online'] ?? $node['status'] ?? null, 'timestamp' => $timestamp,
                ];
                return;
            }
            // Only traverse device containers; events are not GPS devices.
            if (array_is_list($node)) {
                foreach ($node as $child) if (is_array($child)) $visit($child);
            } else {
                foreach (['items', 'data'] as $key) if (isset($node[$key]) && is_array($node[$key])) $visit($node[$key]);
            }
        };
        $visit($payload);
        return $result;
    }

    public function forGroup(?Grupo $group): ?array
    {
        if ($group?->gps_activo === false || !$group?->gps_device_id) return null;
        return collect($this->devices())->firstWhere('id', (int) $group->gps_device_id);
    }

    public function mapUrl(?Grupo $group): string
    {
        try { $device = $this->forGroup($group); } catch (\Throwable) { $device = null; }
        return isset($device['lat'], $device['lng'])
            ? 'https://www.google.com/maps?q='.$device['lat'].','.$device['lng']
            : rtrim(config('gps.base_url'), '/').'/ui/map/objects/list';
    }
}
