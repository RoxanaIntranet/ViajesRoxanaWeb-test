<?php

namespace Tests\Feature;

use App\Services\WhatsAppService;
use Tests\TestCase;

class InscripcionControllerTest extends TestCase
{
    public function test_envio_whatsapp_no_envia_sin_token(): void
    {
        config(['services.whatsapp.token' => '']);

        $this->assertFalse(WhatsAppService::enviarWhatsApp('987654321', 'Test User'));
    }

    public function test_formato_telefono_agrega_codigo_de_peru(): void
    {
        $this->assertSame('51987654321', WhatsAppService::formatPhoneE164('987654321'));
        $this->assertSame('51987654321', WhatsAppService::formatPhoneE164('51987654321'));
    }
}
