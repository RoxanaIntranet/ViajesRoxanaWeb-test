<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Jobs\MigrateGeolocalizacionToDatabase;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Schedule geolocation data migration at 3am Peru time daily
Schedule::job(new MigrateGeolocalizacionToDatabase())
    ->dailyAt('03:00')
    ->timezone('America/Lima')
    ->name('migrate-geolocation-data')
    ->withoutOverlapping()
    ->onOneServer();

// Respaldo del job demorado. Si el worker no estaba al programar, esta
// pasada recoge la alarma. Sin cron de schedule:run, no corre.
Schedule::command('avisos:enviar-programados')
    ->everyMinute()
    ->timezone('America/Lima')
    ->name('send-scheduled-notices')
    ->withoutOverlapping(10)
    ->onOneServer();
