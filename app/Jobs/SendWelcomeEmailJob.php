<?php

namespace App\Jobs;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendWelcomeEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public User $user
    ) {
    }

    public function handle(): void
    {
        try {
            Mail::send('emails.welcome', ['user' => $this->user], function ($message) {
                $message->to($this->user->email, $this->user->name)
                    ->subject('Registro exitoso en Viajes Roxana');
            });
        } catch (\Throwable $exception) {
            Log::error('No se pudo enviar el correo de bienvenida tras el registro.', [
                'user_id' => $this->user->id,
                'email' => $this->user->email,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
