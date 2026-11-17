<?php

// importaciones de controladores
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\ConfirmablePasswordController;
use App\Http\Controllers\Auth\EmailVerificationNotificationController;
use App\Http\Controllers\Auth\EmailVerificationPromptController;
use App\Http\Controllers\Auth\LoginOtpController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\PasswordController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\Auth\VerifyEmailController;
use App\Http\Controllers\AutorizacionController;
use App\Http\Controllers\AutorizacionPadreController;
use App\Http\Controllers\CheckInController;
use App\Http\Controllers\DoctorDashboardController;
use App\Http\Controllers\EquipajeController;
use App\Http\Controllers\FichaPublicaNfcController;
use App\Http\Controllers\GeolocalizacionController;
use App\Http\Controllers\GpsManualController;
use App\Http\Controllers\GpsRapidoController;
use App\Http\Controllers\GrupoController;
use App\Http\Controllers\GrupoCronogramaController;
use App\Http\Controllers\GrupoItinerarioController;
use App\Http\Controllers\HijoController;
use App\Http\Controllers\ImportController;
use App\Http\Controllers\InscripcionController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\MensajeAlumnoController;
use App\Http\Controllers\MisViajesController;
use App\Http\Controllers\MonitoreoController;
use App\Http\Controllers\NfcEventGroupController;
use App\Http\Controllers\NfcItinerarioController;
use App\Http\Controllers\NfcModeController;
use App\Http\Controllers\NotificacionController;
use App\Http\Controllers\PagoController;
use App\Http\Controllers\PagoCuotaController;
use App\Http\Controllers\PaqueteController;
use App\Http\Controllers\ParticipanteController;
use App\Http\Controllers\PerfilHijoController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PulseraNfcController;
use App\Http\Controllers\RecorridoPaqueteController;
use App\Http\Controllers\SendMessageController;
use App\Http\Controllers\SubgrupoController;
use App\Http\Controllers\TcDashboardController;
use App\Http\Controllers\TrazabilidadController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VisorGpsController;
use App\Services\AutorizacionService;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    $user = auth()->user();
    $userData = null;

    if ($user) {
        if ($user->isEncargado()) { return redirect()->route('dashboard-encargado'); }
        if ((int) $user->rol === 3) {
            return redirect()->route('dashboard-tc');
        }

        if ((int) $user->rol === 4) {
            return redirect()->route('dashboard-doctor');
        }

        $userData = $user->load([
            'hijos.inscripciones.grupo.paquete',
            'hijos.inscripciones.subgrupo.tc',
            'hijos.saludFicha:id,hijo_id,porcentaje_salud',
            'hijos.nutricionFicha:id,hijo_id,porcentaje_nutricion',
            'hijos.equipajes:id,hijo_id,tip_maleta,created_at',
        ]);
    }

    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
        'user_with_children' => $userData,
        'autorizaciones_pendientes' => $user && $userData
            ? app(AutorizacionService::class)->tarjetasInicio($user)
            : [],
    ]);
});

// Ficha pública al escanear Fichas NFC (token único de 32 caracteres hex)
Route::get('/ficha/{token}', [FichaPublicaNfcController::class, 'show'])
    ->name('ficha-publica.show')
    ->where('token', '[A-Fa-f0-9]{32}');

Route::get('/ficha/maleta/{token}', [FichaPublicaNfcController::class, 'showMaleta'])
    ->name('ficha-publica.maleta')
    ->where('token', '[A-Fa-f0-9]{32}');

Route::get('/ficha/maleta/{token}/pdf', [FichaPublicaNfcController::class, 'exportEquipajePdf'])
    ->name('ficha-publica.maleta.pdf')
    ->where('token', '[A-Fa-f0-9]{32}');

Route::get('/ficha/{token}/pdf', [FichaPublicaNfcController::class, 'exportEquipajePdf'])
    ->name('ficha-publica.pdf')
    ->where('token', '[A-Fa-f0-9]{32}');

// Enlace propio que se puede usar como GPS manual en grupos o subgrupos.
Route::get('/gps-manual/{gpsManual}', [GpsManualController::class, 'show'])->name('gps-manual.show');

// Enlace público y estable que el administrador puede cambiar de fuente sin
// tener que reenviarlo a las familias.
Route::get('/gps-visor/{visorGps}', [VisorGpsController::class, 'show'])->name('gps-visor.show');

Route::post('/ficha/{token}/asistencia', [FichaPublicaNfcController::class, 'solicitarAsistencia'])
    ->name('ficha-publica.asistencia')
    ->where('token', '[A-Fa-f0-9]{32}');

Route::post('/ficha/{token}/whatsapp', [FichaPublicaNfcController::class, 'enviarMensajeWhatsApp'])
    ->middleware('throttle:ficha-whatsapp')
    ->name('ficha-publica.whatsapp')
    ->where('token', '[A-Fa-f0-9]{32}');

// Fotos de paquetes y maletas guardadas en storage.
Route::get('/media/{path}', [MediaController::class, 'show'])
    ->where('path', '.*')
    ->name('media.show');

// Ruta pública para ver equipajes por DNI del hijo (NFC)
Route::get('/tag/{dni_hijo}', [EquipajeController::class, 'showByDni'])
    ->name('equipaje.show-by-dni')
    ->where('dni_hijo', '[0-9]+');

Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified', 'admin', 'nocache'])->name('dashboard');

Route::get('/dashboard-tc', [TcDashboardController::class, 'index'])
    ->middleware(['auth', 'verified', 'tc', 'nocache'])
    ->name('dashboard-tc');

Route::get('/dashboard-tc/subgrupos/{subgrupo}', [TcDashboardController::class, 'show'])
    ->middleware(['auth', 'verified', 'tc', 'nocache'])
    ->name('dashboard-tc.subgrupo.show');

Route::get('/dashboard-doctor', [DoctorDashboardController::class, 'index'])
    ->middleware(['auth', 'verified', 'doctor', 'nocache'])
    ->name('dashboard-doctor');

Route::get('/dashboard-doctor/grupos/{grupo}', [DoctorDashboardController::class, 'show'])
    ->middleware(['auth', 'verified', 'doctor', 'nocache'])
    ->name('dashboard-doctor.grupo.show');

Route::get('/dashboard-doctor/grupos/{grupo}/hijos/{hijo}', [DoctorDashboardController::class, 'showHijo'])
    ->middleware(['auth', 'verified', 'doctor', 'nocache'])
    ->name('dashboard-doctor.grupo.hijo.show');

Route::middleware(['guest', 'nocache'])->group(function () {
    Route::get('register', [RegisteredUserController::class, 'create'])
        ->name('register');

    Route::post('register/verify-group', [RegisteredUserController::class, 'verifyGroupCode'])
        ->name('register.verify-group');

    Route::post('register/check-step-1', [RegisteredUserController::class, 'checkStep1'])
        ->name('register.check-step-1');

    Route::post('register', [RegisteredUserController::class, 'store']);

    Route::get('login', [AuthenticatedSessionController::class, 'create'])
        ->name('login');

    Route::get('forgot-password', function () {
        return redirect()->route('login');
    })->middleware('guest')->name('password.request');

    Route::post('forgot-password', [PasswordResetLinkController::class, 'store'])
        ->name('password.email');

    Route::get('reset-password/{token}', [NewPasswordController::class, 'create'])
        ->name('password.reset');

    Route::post('reset-password', [NewPasswordController::class, 'store'])
        ->name('password.store');
});

// POST de login sin guest: si Atrás dejó el formulario en pantalla con sesión
// activa, las credenciales nuevas deben autenticar a ese usuario (no redirigir
// en silencio con la sesión anterior).
Route::middleware('nocache')->group(function () {
    Route::post('login', [AuthenticatedSessionController::class, 'store']);

    Route::prefix('login/otp')->name('login.otp.')->group(function () {
        Route::post('channels', [LoginOtpController::class, 'channels'])->name('channels');
        Route::post('send', [LoginOtpController::class, 'send'])->name('send');
        Route::post('verify', [LoginOtpController::class, 'verify'])->name('verify');
    });
});

Route::middleware(['auth', 'nocache'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // Rutas específicas de equipaje (deben ir antes del resource)
    Route::get('/equipaje/export-pdf', [EquipajeController::class, 'exportPdf'])->name('equipaje.export-pdf');
    Route::get('/equipaje/seguimiento-pdf', [EquipajeController::class, 'exportSeguimiento'])->name('equipaje.seguimiento-pdf');
    Route::post('/equipaje/{equipaje}/confirmar', [EquipajeController::class, 'confirmar'])->name('equipaje.confirmar');
    Route::resource('equipaje', EquipajeController::class);

    // Ruta específica para equipaje por hijo
    Route::get('/equipaje/hijo/{hijo}', [EquipajeController::class, 'index'])->name('equipaje.index.hijo');
    Route::post('/equipaje/hijo/{hijo}', [EquipajeController::class, 'store'])->name('equipaje.store.hijo');

    // Rutas para Mis Viajes
    Route::get('/mis-viajes', [MisViajesController::class, 'index'])->name('mis-viajes.index');
    Route::get('/mis-viajes/{grupo}/documentos/{documento}/descargar', [MisViajesController::class, 'descargarDocumento'])
        ->whereNumber('documento')
        ->name('mis-viajes.documentos.descargar');
    Route::get('/mis-viajes/{grupo}', [MisViajesController::class, 'show'])->name('mis-viajes.show');

    // Vinculación de padres con alumnos registrados previamente por el colegio.
    Route::post('/hijos/buscar-preinscripcion', [HijoController::class, 'buscarPreinscripcion'])
        ->middleware('throttle:10,1')
        ->name('hijos.buscar-preinscripcion');
    Route::post('/hijos/vincular-preinscripcion', [HijoController::class, 'vincularPreinscripcion'])->name('hijos.vincular-preinscripcion');

    // Alta manual reservada para administradores desde el CRUD de hijos.
    Route::post('/hijos', [HijoController::class, 'store'])->name('hijos.store');

    Route::get('/monitoreo', [MonitoreoController::class, 'index'])->name('monitoreo.index');
    Route::get('/monitoreo/{subgrupo}', [MonitoreoController::class, 'show'])->name('monitoreo.show');
    Route::patch('/monitoreo/{subgrupo}/presencia', [MonitoreoController::class, 'presencia'])->name('monitoreo.presencia');
    Route::delete('/monitoreo/{subgrupo}/presencia', [MonitoreoController::class, 'limpiarPresencia'])->name('monitoreo.presencia.limpiar');

    Route::middleware('admin')->group(function () {
        Route::get('/gps/devices', [App\Http\Controllers\GpsController::class, 'index'])->name('gps.devices');
        Route::get('/gps-rapido', [GpsRapidoController::class, 'index'])->name('gps-rapido.index');
        Route::get('/visores-gps', [VisorGpsController::class, 'index'])->name('gps-visor.index');
        Route::post('/visores-gps', [VisorGpsController::class, 'store'])->name('gps-visor.store');
        Route::patch('/visores-gps/{visorGps:id}', [VisorGpsController::class, 'update'])->name('gps-visor.update');
        Route::delete('/visores-gps/{visorGps:id}', [VisorGpsController::class, 'destroy'])->name('gps-visor.destroy');
        Route::post('/gps-manual', [GpsManualController::class, 'store'])->name('gps-manual.store');
        Route::patch('/gps-manual/{gpsManual:id}', [GpsManualController::class, 'update'])->name('gps-manual.update');
        Route::delete('/gps-manual/{gpsManual:id}', [GpsManualController::class, 'destroy'])->name('gps-manual.destroy');
        Route::get('/nfc-modes', [NfcItinerarioController::class, 'index'])->name('nfc-modes.index');
        Route::get('/nfc-modes/grupo/{grupo}', [NfcItinerarioController::class, 'show'])->name('nfc-modes.grupo');
        Route::post('/nfc-modes/grupo/{grupo}/activar', [NfcItinerarioController::class, 'activar'])->name('nfc-modes.activar');
        Route::post('/nfc-modes/grupo/{grupo}/desactivar', [NfcItinerarioController::class, 'desactivar'])->name('nfc-modes.desactivar');
        Route::delete('/nfc-modes/grupo/{grupo}/subgrupo/{subgrupo}', [NfcItinerarioController::class, 'quitar'])->name('nfc-modes.quitar');
        Route::post('/nfc-modes/grupo/{grupo}/enviar', [NfcItinerarioController::class, 'enviar'])->name('nfc-modes.enviar');
        Route::post('/nfc-modes/grupo/{grupo}/programar', [NfcItinerarioController::class, 'programar'])->name('nfc-modes.programar');
        Route::patch('/nfc-modes/grupo/{grupo}/programar/{envio}/cancelar', [NfcItinerarioController::class, 'cancelarProgramacion'])->name('nfc-modes.programar.cancelar');
        Route::post('/nfc-event-groups', [NfcEventGroupController::class, 'store'])->name('nfc-event-groups.store');
        Route::put('/nfc-event-groups/{nfcEventGroup}', [NfcEventGroupController::class, 'update'])->name('nfc-event-groups.update');
        Route::patch('/nfc-event-groups/reorder', [NfcEventGroupController::class, 'reorder'])->name('nfc-event-groups.reorder');
        Route::post('/nfc-event-groups/{nfcEventGroup}/duplicate', [NfcEventGroupController::class, 'duplicate'])->name('nfc-event-groups.duplicate');
        Route::delete('/nfc-event-groups/{nfcEventGroup}', [NfcEventGroupController::class, 'destroy'])->name('nfc-event-groups.destroy');
        Route::post('/nfc-modes', [NfcModeController::class, 'store'])->name('nfc-modes.store');
        Route::put('/nfc-modes/{nfcMode}', [NfcModeController::class, 'update'])->name('nfc-modes.update');
        Route::post('/nfc-modes/{nfcMode}/send-group', [NfcModeController::class, 'sendGroup'])->name('nfc-modes.send-group');
        Route::patch('/nfc-modes/reorder', [NfcModeController::class, 'reorder'])->name('nfc-modes.reorder');
        Route::patch('/nfc-modes/{nfcMode}/activate', [NfcModeController::class, 'activate'])->name('nfc-modes.activate');
        Route::patch('/nfc-modes/{nfcMode}/deactivate', [NfcModeController::class, 'deactivate'])->name('nfc-modes.deactivate');
        Route::delete('/nfc-modes/{nfcMode}', [NfcModeController::class, 'destroy'])->name('nfc-modes.destroy');
        Route::get('/check-in', [CheckInController::class, 'index'])->name('check-in.index');
        Route::patch('/check-in/{participante}', [CheckInController::class, 'update'])->name('check-in.update');
        // Ruta para importar alumnos desde un archivo Excel
        Route::post('/importar-alumnos', [ImportController::class, 'importar'])->name('importar.alumnos');
        // Ruta específica debe ir antes del resource
        Route::get('/hijos-all', [HijoController::class, 'allChildren'])->name('hijos.all');
        Route::get('/hijos-all/pdf', [HijoController::class, 'exportFilteredPdf'])->name('hijos.all.pdf');
        Route::patch('/hijos/{hijo}/pulsera-nfc', [HijoController::class, 'assignPulsera'])->name('hijos.assign-pulsera');
        Route::resource('hijos', HijoController::class)->except(['store']);
        Route::delete('/hijos/parent/{user}', [HijoController::class, 'destroyParent'])->name('hijos.destroy-parent');
        Route::resource('users', UserController::class)->except(['show', 'create', 'edit']);
        // {pulsera} debe coincidir con PulseraNfc $pulsera; si no, update/delete no resuelven el modelo.
        Route::post('Fichas-nfc/liberar-asignadas', [PulseraNfcController::class, 'liberarAsignadas'])
            ->name('Fichas-nfc.liberar-asignadas');
        Route::get('Fichas-nfc/exportar', [PulseraNfcController::class, 'export'])
            ->name('Fichas-nfc.export');
        Route::resource('Fichas-nfc', PulseraNfcController::class)
            ->except(['show', 'create', 'edit'])
            ->parameters(['Fichas-nfc' => 'pulsera']);
        Route::resource('pagos', PagoController::class)->except(['show', 'create', 'edit']);
        Route::post('pagos/{pago}/cuotas', [PagoCuotaController::class, 'store'])->name('pagos.cuotas.store');
        Route::delete('pagos/{pago}/cuotas/{pagoCuota}', [PagoCuotaController::class, 'destroy'])->name('pagos.cuotas.destroy');

        Route::resource('paquetes', PaqueteController::class);
        Route::get('/grupos/{grupo}/participantes', [ParticipanteController::class, 'index'])->name('grupos.participantes.index');
        Route::post('/grupos/{grupo}/participantes', [ParticipanteController::class, 'store'])->name('grupos.participantes.store');
        Route::post('/grupos/{grupo}/participantes/auto-asignar-pulseras', [ParticipanteController::class, 'autoAsignarPulseras'])
            ->name('grupos.participantes.auto-asignar-pulseras');
        Route::delete('/grupos/{grupo}/participantes', [ParticipanteController::class, 'destroyAll'])
            ->name('grupos.participantes.destroy-all');
        Route::put('/grupos/{grupo}/participantes/{participante}', [ParticipanteController::class, 'update'])->name('grupos.participantes.update');
        Route::delete('/grupos/{grupo}/participantes/{participante}', [ParticipanteController::class, 'destroy'])->name('grupos.participantes.destroy');
        Route::patch('/participantes/{participante}/subgrupo', [ParticipanteController::class, 'updateSubgrupo'])
            ->name('participantes.update-subgrupo');
        Route::get('/grupos/{grupo}/itinerario', [GrupoItinerarioController::class, 'index'])->name('grupos.itinerario.index');
        Route::post('/grupos/{grupo}/itinerario', [GrupoItinerarioController::class, 'store'])->name('grupos.itinerario.store');
        Route::put('/grupos/{grupo}/itinerario/{grupoItinerario}', [GrupoItinerarioController::class, 'update'])->name('grupos.itinerario.update');
        Route::delete('/grupos/{grupo}/itinerario/{grupoItinerario}', [GrupoItinerarioController::class, 'destroy'])->name('grupos.itinerario.destroy');
        Route::get('/grupos/{grupo}/cronograma', [GrupoCronogramaController::class, 'index'])->name('grupos.cronograma.index');
        Route::post('/grupos/{grupo}/cronograma', [GrupoCronogramaController::class, 'store'])->name('grupos.cronograma.store');
        Route::put('/grupos/{grupo}/cronograma/{grupoCronograma}', [GrupoCronogramaController::class, 'update'])->name('grupos.cronograma.update');
        Route::delete('/grupos/{grupo}/cronograma/{grupoCronograma}', [GrupoCronogramaController::class, 'destroy'])->name('grupos.cronograma.destroy');
        Route::patch('/grupos/{grupo}/toggle-ver-fichas', [GrupoController::class, 'toggleVerFichas'])->name('grupos.toggle-ver-fichas');
        Route::patch('/grupos/{grupo}/toggle-status', [GrupoController::class, 'toggleStatus'])->name('grupos.toggle-status');
        Route::patch('/grupos/{grupo}/gps-device', [GrupoController::class, 'updateGpsDevice'])->name('grupos.update-gps-device');
        Route::resource('grupos', GrupoController::class);
        // Rutas específicas de subgrupos
        Route::get('/subgrupos/grupo/{grupo}', [SubgrupoController::class, 'getByGrupo'])->name('subgrupos.by-grupo');
        Route::patch('/subgrupos/{subgrupo}/toggle-status', [SubgrupoController::class, 'toggleStatus'])->name('subgrupos.toggle-status');
        Route::patch('/subgrupos/{subgrupo}/gps', [SubgrupoController::class, 'updateGps'])->name('subgrupos.update-gps');
        Route::post('/subgrupos/{subgrupo}/asignaciones', [SubgrupoController::class, 'assignInscripciones'])->name('subgrupos.assign-inscripciones');
        Route::resource('subgrupos', SubgrupoController::class);

        Route::resource('inscripciones', InscripcionController::class)->parameters(['inscripciones' => 'inscripcion']);
        Route::patch('/inscripciones/{inscripcion}/subgrupo', [InscripcionController::class, 'updateSubgrupo'])->name('inscripciones.update-subgrupo');
        Route::patch('recorrido-paquetes/update-order', [RecorridoPaqueteController::class, 'updateOrder'])->name('recorrido-paquetes.update-order');
        Route::resource('recorrido-paquetes', RecorridoPaqueteController::class);
        Route::resource('geolocalizacion', GeolocalizacionController::class);
        Route::get('geolocalizacion/{grupo}/history', [GeolocalizacionController::class, 'getGroupHistory'])->name('geolocalizacion.group.history');

        Route::get('/autorizaciones', [AutorizacionController::class, 'index'])->name('autorizaciones.index');
        Route::get('/autorizaciones/crear', [AutorizacionController::class, 'create'])->name('autorizaciones.create');
        Route::post('/autorizaciones/vista-previa', [AutorizacionController::class, 'vistaPrevia'])->name('autorizaciones.vista-previa');
        Route::post('/autorizaciones', [AutorizacionController::class, 'store'])->name('autorizaciones.store');
        Route::get('/autorizaciones/{autorizacion}', [AutorizacionController::class, 'show'])->name('autorizaciones.show');
        Route::get('/autorizaciones/{autorizacion}/editar', [AutorizacionController::class, 'edit'])->name('autorizaciones.edit');
        Route::put('/autorizaciones/{autorizacion}', [AutorizacionController::class, 'update'])->name('autorizaciones.update');
        Route::delete('/autorizaciones/{autorizacion}', [AutorizacionController::class, 'destroy'])->name('autorizaciones.destroy');
        Route::post('/autorizaciones/{autorizacion}/publicar', [AutorizacionController::class, 'publicar'])->name('autorizaciones.publicar');
        Route::post('/autorizaciones/{autorizacion}/cerrar', [AutorizacionController::class, 'cerrar'])->name('autorizaciones.cerrar');
        Route::post('/autorizaciones/{autorizacion}/reenviar', [AutorizacionController::class, 'reenviar'])->name('autorizaciones.reenviar');
        Route::get('/autorizaciones/{autorizacion}/exportar', [AutorizacionController::class, 'exportar'])->name('autorizaciones.exportar');
        Route::get('/autorizaciones/{autorizacion}/anexo', [AutorizacionController::class, 'anexo'])->name('autorizaciones.anexo');

        Route::get('trazabilidad', [TrazabilidadController::class, 'index'])->name('trazabilidad.index');
        Route::get('trazabilidad/mensaje/{subgrupo}', [TrazabilidadController::class, 'mensaje'])->name('trazabilidad.mensaje');
        Route::post('trazabilidad/mensaje/{subgrupo}', [TrazabilidadController::class, 'enviarMensaje'])->name('trazabilidad.enviar-mensaje');

        Route::get('mensajes-alumnos', [MensajeAlumnoController::class, 'index'])->name('mensajes-alumnos.index');
        Route::get('mensajes-alumnos/{subgrupo}', [MensajeAlumnoController::class, 'mensaje'])->name('mensajes-alumnos.mensaje');
        Route::post('mensajes-alumnos/{subgrupo}', [MensajeAlumnoController::class, 'enviar'])->name('mensajes-alumnos.enviar');

        Route::resource('notificaciones', NotificacionController::class)->parameters(['notificaciones' => 'notificacion']);

        // Rutas para envío masivo de mensajes
        Route::get('/send-message/bulk', [SendMessageController::class, 'bulkMessage'])->name('send-message.bulk');
        Route::post('/send-message/bulk/send', [SendMessageController::class, 'sendBulkMessage'])->name('send-message.bulk.send');
        Route::post('/send-message/bulk/users-by-groups', [SendMessageController::class, 'getUsersByGroups'])->name('send-message.bulk.users-by-groups');
    });

    Route::get('/mis-autorizaciones/{respuesta}', [AutorizacionPadreController::class, 'show'])->name('mis-autorizaciones.show');
    Route::post('/mis-autorizaciones/{respuesta}/codigo', [AutorizacionPadreController::class, 'codigo'])
        ->middleware('throttle:6,1')
        ->name('mis-autorizaciones.codigo');
    Route::post('/mis-autorizaciones/{respuesta}/confirmar', [AutorizacionPadreController::class, 'confirmar'])
        ->middleware('throttle:6,1')
        ->name('mis-autorizaciones.confirmar');
    Route::get('/mis-autorizaciones/{respuesta}/anexo', [AutorizacionPadreController::class, 'anexo'])
        ->name('mis-autorizaciones.anexo');
    Route::get('/mis-autorizaciones/{respuesta}/comprobante', [AutorizacionPadreController::class, 'comprobante'])
        ->name('mis-autorizaciones.comprobante');

    // Rutas para perfil del hijo
    Route::get('/perfil/hijo/{hijo}', [PerfilHijoController::class, 'show'])->name('perfil.hijo');
    Route::get('/perfil/hijo/{hijo}/pdf', [PerfilHijoController::class, 'exportPdf'])->name('perfil.hijo.pdf');
    Route::post('/perfil/hijo/{hijo}/update', [PerfilHijoController::class, 'update'])->name('perfil.hijo.update');

    // Rutas para ficha de salud usando PerfilHijoController
    Route::post('/perfil/hijo/{hijo}/salud', [PerfilHijoController::class, 'storeSaludFicha'])->name('salud.ficha.store');
    Route::put('/perfil/hijo/{hijo}/salud', [PerfilHijoController::class, 'updateSaludFicha'])->name('salud.ficha.update');
    Route::delete('/perfil/hijo/{hijo}/salud', [PerfilHijoController::class, 'destroySaludFicha'])->name('salud.ficha.destroy');

    // Rutas para ficha nutricional usando PerfilHijoController
    Route::post('/perfil/hijo/{hijo}/nutricion', [PerfilHijoController::class, 'storeNutricionFicha'])->name('nutricion.ficha.store');
    Route::put('/perfil/hijo/{hijo}/nutricion', [PerfilHijoController::class, 'updateNutricionFicha'])->name('nutricion.ficha.update');
    Route::delete('/perfil/hijo/{hijo}/nutricion', [PerfilHijoController::class, 'destroyNutricionFicha'])->name('nutricion.ficha.destroy');

    // Rutas API para Mapbox
    Route::prefix('api/mapbox')->group(function () {
        Route::get('/token', [App\Http\Controllers\MapboxController::class, 'getMapboxTokenPublic'])->name('mapbox.token');
        Route::post('/reverse-geocode', [App\Http\Controllers\MapboxController::class, 'reverseGeocode'])->name('mapbox.reverse-geocode');
        Route::post('/search-places', [App\Http\Controllers\MapboxController::class, 'searchPlaces'])->name('mapbox.search-places');
        Route::post('/calculate-distance', [App\Http\Controllers\MapboxController::class, 'calculateDistance'])->name('mapbox.calculate-distance');
        Route::post('/get-route', [App\Http\Controllers\MapboxController::class, 'getRoute'])->name('mapbox.get-route');
    });

    // Rutas API para ubicación de hijos
    Route::prefix('api/hijo-location')->group(function () {
        Route::get('/{hijo:id}/last', [App\Http\Controllers\HijoLocationController::class, 'getLastLocation'])->name('hijo.location.last');
        Route::get('/{hijo:id}/history', [App\Http\Controllers\HijoLocationController::class, 'getLocationHistory'])->name('hijo.location.history');
        Route::get('/{hijo:id}/stats', [App\Http\Controllers\HijoLocationController::class, 'getLocationStats'])->name('hijo.location.stats');
    });

    // Rutas web para ubicación de hijos (para componentes frontend)
    Route::get('/hijo-location/{hijo:id}/last', [App\Http\Controllers\HijoLocationController::class, 'getLastLocation'])->name('web.hijo.location.last');
    Route::get('/hijo-location/{hijo:id}/checkpoints', [App\Http\Controllers\HijoLocationController::class, 'getCheckpoints'])->name('web.hijo.location.checkpoints');
    Route::get('/hijo-location/{hijo:id}/checkpoints/pdf', [App\Http\Controllers\HijoLocationController::class, 'exportCheckpoints'])->name('web.hijo.location.checkpoints.pdf');
    Route::get('/hijo-location/{hijo:id}/history', [App\Http\Controllers\HijoLocationController::class, 'getLocationHistory'])->name('web.hijo.location.history');
    Route::get('/hijo-location/{hijo:id}/stats', [App\Http\Controllers\HijoLocationController::class, 'getLocationStats'])->name('web.hijo.location.stats');

    Route::get('verify-email', EmailVerificationPromptController::class)
        ->name('verification.notice');

    Route::get('verify-email/{id}/{hash}', VerifyEmailController::class)
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');

    Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:6,1')
        ->name('verification.send');

    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])
        ->name('password.confirm');

    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store']);

    Route::put('password', [PasswordController::class, 'update'])->name('password.update');

    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])
        ->name('logout');
});

Route::middleware(['auth', 'verified', 'nocache'])->group(function () {
    Route::get('/dashboard-encargado', [\App\Http\Controllers\EncargadoDashboardController::class, 'index'])->name('dashboard-encargado');
    Route::post('/dashboard-encargado/subgrupos/{subgrupo}/registros', [\App\Http\Controllers\EncargadoDashboardController::class, 'store'])->name('encargado.registros.store');
    Route::put('/dashboard-encargado/subgrupos/{subgrupo}/habitacion', [\App\Http\Controllers\EncargadoDashboardController::class, 'updateRoom'])->name('encargado.alumnos.room');
    Route::put('/dashboard-encargado/subgrupos/{subgrupo}/pulsera-puesta', [\App\Http\Controllers\EncargadoDashboardController::class, 'updateBraceletWorn'])->name('encargado.alumnos.pulsera-puesta');
});
