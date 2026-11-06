<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AutorizacionOtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $nombreHijo,
        public string $code,
        public int $expiresInMinutes,
        public bool $eliminaCuenta = false,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->eliminaCuenta
                ? 'Código para confirmar la eliminación de tu cuenta'
                : 'Código para confirmar tu autorización',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.autorizacion-otp',
        );
    }
}
