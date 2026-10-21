<?php

namespace Tests\Feature;

use App\Services\GpsService;
use Illuminate\Support\Facades\{Cache, Http};
use Tests\TestCase;

class GpsServiceTest extends TestCase
{
    public function test_login_and_paginated_devices_only_return_safe_fields(): void
    {
        Cache::flush();
        config(['gps.base_url' => 'https://gps.example.test', 'gps.api_hash' => null, 'gps.email' => 'test@example.test', 'gps.password' => 'test']);
        Http::preventStrayRequests();
        Http::fake([
            '*/api/login' => Http::response(['user_api_hash' => 'secret']),
            '*/api/get_devices*' => Http::sequence()
                ->push(['items' => ['data' => [['id' => 1, 'name' => 'Bus 1', 'lat' => -12.1, 'lng' => -77.1, 'online' => 'online', 'timestamp' => 1792590000, 'secret' => 'hidden']], 'last_page' => 2], 'events' => [['id' => 99, 'lat' => 1, 'lng' => 2]]])
                ->push(['items' => ['data' => [['id' => 2, 'name' => 'Bus 2', 'lat' => null, 'lng' => null]], 'last_page' => 2]]),
        ]);
        $gps = app(GpsService::class);
        $devices = $gps->devices();
        $this->assertCount(2, $devices);
        $this->assertSame(-12.1, $devices[0]['lat']);
        $this->assertArrayNotHasKey('secret', $devices[0]);
        $this->assertNull($devices[1]['lat']);
        $this->assertSame($devices, $gps->devices());
        Http::assertSentCount(3);
    }

    public function test_grouped_response_rejects_invalid_coordinates_and_inactive_devices(): void
    {
        $devices = app(GpsService::class)->normalize([['id' => 0, 'title' => 'Group', 'items' => [
            ['id' => 1, 'name' => 'Active', 'lat' => '0', 'lng' => '0'],
            ['id' => 2, 'name' => 'Invalid', 'lat' => 91, 'lng' => 180],
            ['id' => 3, 'name' => 'Disabled', 'lat' => 1, 'lng' => 1, 'active' => false],
        ]]]);
        $this->assertCount(2, $devices);
        $this->assertSame(0.0, $devices[0]['lat']);
        $this->assertNull($devices[1]['lat']);
        $this->assertNull($devices[0]['timestamp']);
    }

    public function test_direct_hash_and_group_map_link(): void
    {
        Cache::flush();
        config(['gps.base_url' => 'https://gps.example.test', 'gps.api_hash' => 'direct']);
        Http::preventStrayRequests();
        Http::fake(['*/api/get_devices*' => Http::response(['items' => ['data' => [
            ['id' => 7, 'name' => 'Bus', 'lat' => -12.1, 'lng' => -77.1],
        ]]])]);
        $group = new \App\Models\Grupo(['gps_device_id' => 7]);
        $this->assertSame('https://www.google.com/maps?q=-12.1,-77.1', app(GpsService::class)->mapUrl($group));
        Http::assertSent(fn ($request) => $request['user_api_hash'] === 'direct');
        Http::assertSentCount(1);
    }

}
