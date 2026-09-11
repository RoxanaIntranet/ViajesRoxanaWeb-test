<?php

namespace App\Jobs;

use App\Models\Hijo;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendFichasCompletasEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public Hijo $hijo
    ) {
    }

    public function handle(): void
    {
        if (! $this->hijo->relationLoaded('user')) {
            $this->hijo->load('user');
        }

        if (! $this->hijo->user || empty($this->hijo->user->email)) {
            return;
        }

        $appUrl = rtrim((string) config('app.url'), '/') ?: url('/');

        try {
            Mail::send('emails.fichas-completas', [
                'hijo' => $this->hijo,
                'user' => $this->hijo->user,
                'appUrl' => $appUrl,
            ], function ($message) {
                $message->to($this->hijo->user->email, $this->hijo->user->name)
                    ->subject('Fichas del alumno completadas');
            });
        } catch (\Throwable $exception) {
            Log::warning('No se pudo enviar el correo de fichas completas.', [
                'hijo_id' => $this->hijo->id,
                'user_id' => $this->hijo->user->id,
                'email' => $this->hijo->user->email,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
