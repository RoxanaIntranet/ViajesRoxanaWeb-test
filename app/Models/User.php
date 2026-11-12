<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Jobs\SendResetPasswordWhatsAppJob;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROL_PADRE = 1;

    public const ROL_ADMIN = 2;

    public const ROL_TC = 3;

    public const ROL_DOCTOR = 4;

    public const ROL_ENCARGADO = 5;
    public function isEncargado(): bool { return (int) $this->rol === self::ROL_ENCARGADO; }
    public const ROLES = [
        self::ROL_PADRE => 'Padre',
        self::ROL_ADMIN => 'Admin',
        self::ROL_TC => 'TC',
        self::ROL_DOCTOR => 'Doctor',
        self::ROL_ENCARGADO => 'Encargado',
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'tipo_doc',
        'dni',
        'parentesco',
        'fecha_nacimiento',
        'password', 
        'is_admin',
        'rol',
        'estado',
        'privacy_policy_accepted',
        'terms_accepted',
        'marketing_accepted',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'rol' => 'integer',
            'estado' => 'boolean',
            'tipo_doc' => 'integer',
            'parentesco' => 'integer',
            'fecha_nacimiento' => 'date',
            'privacy_policy_accepted' => 'boolean',
            'terms_accepted' => 'boolean',
            'marketing_accepted' => 'boolean',
        ];
    }

    /**
     * Relaciones
     */
    public function hijos()
    {
        return $this->hasMany(Hijo::class);
    }

    public function inscripciones()
    {
        return $this->hasMany(Inscripcion::class, 'usuario_id');
    }

    public function notificaciones()
    {
        return $this->hasMany(Notificacion::class);
    }

    public function subgruposComoTc()
    {
        return $this->hasMany(Subgrupo::class, 'tc_id');
    }

    public function isAdmin(): bool
    {
        return $this->is_admin || (int) $this->rol === self::ROL_ADMIN;
    }

    public function isTc(): bool
    {
        return (int) $this->rol === self::ROL_TC;
    }

    public function isDoctor(): bool
    {
        return (int) $this->rol === self::ROL_DOCTOR;
    }

    /**
     * Monitoreo del bus: el administrador ve todos, el TC solo los suyos
     * y el doctor solo los subgrupos de sus grupos.
     */
    public function puedeVerMonitoreo(?Subgrupo $subgrupo = null): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        if ($subgrupo === null) {
            return $this->isTc() || $this->isDoctor();
        }

        if ($this->isTc() && (int) $subgrupo->tc_id === (int) $this->id) {
            return true;
        }

        if ($this->isDoctor()) {
            $subgrupo->loadMissing('grupo:id,doctor_id');

            return (int) $subgrupo->grupo?->doctor_id === (int) $this->id;
        }

        return false;
    }

    /**
     * Teléfono completo (código de país + número, solo dígitos) ya usado en otra cuenta.
     */
    public static function existsWithFullPhone(string $fullPhone): bool
    {
        return static::query()->where('phone', $fullPhone)->exists();
    }

    /**
     * Alumnos cuyo equipaje puede gestionar: los propios (padre) o los inscritos
     * en subgrupos donde este usuario es Tour Coordinador.
     */
    public function hijosGestionablesEquipaje()
    {
        if ($this->isTc()) {
            return Hijo::query()->whereHas(
                'inscripciones.subgrupo',
                fn ($query) => $query->where('tc_id', $this->id)
            );
        }

        return $this->hijos();
    }

    public function canManageHijoEquipaje(Hijo $hijo): bool
    {
        return $this->hijosGestionablesEquipaje()
            ->where('hijos.id', $hijo->id)
            ->exists();
    }

    public function gruposComoDoctor()
    {
        return $this->hasMany(Grupo::class,'doctor_id');
    }

    public function pagosCreados()
    {
        return $this->hasMany(Pago::class, 'created_by');
    }

    public function pagosActualizados()
    {
        return $this->hasMany(Pago::class, 'updated_by');
    }

    /**
     * Usa la plantilla de correo propia de Viajes Roxana (emails.reset-password).
     */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ResetPasswordNotification($token));

        if (! empty($this->phone)) {
            try {
                SendResetPasswordWhatsAppJob::dispatch($this, $token);
            } catch (\Throwable $exception) {
                Log::error('No se pudo encolar WhatsApp de restablecer contraseña.', [
                    'user_id' => $this->id,
                    'phone' => $this->phone,
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }

    protected static function booted()
    {
        static::deleting(function ($user) {
            // Eliminar inscripciones asociadas directamente al usuario
            $user->inscripciones()->delete();

            // Eliminar notificaciones asociadas al usuario
            $user->notificaciones()->delete();

            // Eliminar hijos y sus datos relacionados
            $user->hijos()->each(function ($hijo) {
                $hijo->delete();
            });
        });
    }
}
