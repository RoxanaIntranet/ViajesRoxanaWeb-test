<?php

return [
    'base_url' => env('GPS_BASE_URL', 'https://gps.viajesroxana.com'),
    'email' => env('GPS_USER_EMAIL'),
    'password' => env('GPS_USER_PASSWORD'),
    'api_hash' => env('GPS_API_HASH'),
    'timezone' => env('GPS_TIMEZONE', 'America/Lima'),
];
