<?php

namespace App\Jobs;

use App\Models\Hijo;
use App\Models\Participante;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class SendHijoRegistradoEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public Hijo $hijo
    ) {
    }

    public function handle(): void
    {
        if (!$this->hijo->relationLoaded('user')) {
            $this->hijo->load('user');
        }

        if (!$this->hijo->user || empty($this->hijo->user->email)) {
            return;
        }

        $inscripcion = $this->hijo->inscripciones()->with('grupo')->latest('id')->first();
        $participante = Participante::query()->where('hijo_id', $this->hijo->id)->first();
        $appUrl = rtrim((string) config('app.url'), '/') ?: url('/');

        try {
            Mail::send('emails.hijo-vinculacion', [
                'hijo' => $this->hijo,
                'user' => $this->hijo->user,
                'colegio' => $inscripcion?->grupo?->nombre,
                'grado' => $participante?->grado,
                'seccion' => $participante?->seccion,
                'appUrl' => $appUrl,
            ], function ($message) {
                $message->to($this->hijo->user->email, $this->hijo->user->name)
                    ->subject('Vinculación de hijo completada');
            });
        } catch (\Throwable $exception) {
            Log::warning('No se pudo enviar el correo de vinculación de hijo.', [
                'hijo_id' => $this->hijo->id,
                'user_id' => $this->hijo->user->id,
                'email' => $this->hijo->user->email,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
