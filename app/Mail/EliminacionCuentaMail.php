<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EliminacionCuentaMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  'aviso'|'confirmacion'  $tipo
     */
    public function __construct(
        public string $nombre,
        public string $tipo,
        public ?string $url = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->tipo === 'confirmacion'
                ? 'Confirmación de eliminación de cuenta'
                : 'Solicitud de eliminación de cuenta y datos personales',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.eliminacion-cuenta',
        );
    }
};
