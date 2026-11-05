<?php

namespace App\Services;

use App\Models\Autorizacion;
use App\Models\AutorizacionRespuesta;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Storage;

class AutorizacionPdf
{
    public function guardar(AutorizacionRespuesta $respuesta): string
    {
        $respuesta->loadMissing(['version', 'autorizacion']);
        $bytes = Pdf::loadView('autorizaciones.comprobante-pdf', $this->datos($respuesta))
            ->setPaper('a4')
            ->output();

        $path = 'autorizaciones/'.$respuesta->id.'-'.$respuesta->codigo.'.pdf';
        Storage::disk('local')->put($path, $bytes);

        $respuesta->pdf_path = $path;
        $respuesta->save();

        return $path;
    }

    public function bytes(AutorizacionRespuesta $respuesta): string
    {
        $respuesta->loadMissing('version');

        return Pdf::loadView('autorizaciones.comprobante-pdf', $this->datos($respuesta))
            ->setPaper('a4')
            ->output();
    }

    /**
     * @return array<string, mixed>
     */
    private function datos(AutorizacionRespuesta $respuesta): array
    {
        $version = $respuesta->version;
        $frases = Autorizacion::frases($version->finalidad, filled($version->anexo_sha256));

        return [
            'logoSrc' => FichasCompletasPdf::logoSrc(),
            'codigo' => $respuesta->codigo,
            'confirmadoEn' => $respuesta->confirmado_at
                ? $respuesta->confirmado_at->timezone('America/Lima')->format('d/m/Y H:i').' (hora de Perú)'
                : '—',
            'respuesta' => $respuesta->etiquetaRespuesta(),
            'alumno' => $respuesta->nombre_hijo,
            'documento' => $respuesta->documento_hijo ?: '—',
            'padre' => $respuesta->nombre_padre ?: '—',
            'parentesco' => $respuesta->parentesco,
            'titulo' => $version->titulo,
            'detalle' => $version->detalle,
            'si_no_autoriza' => filled($version->si_no_autoriza) ? $version->si_no_autoriza : null,
            'prefijo_si_no' => $frases['si_no'],
            'version' => $version->numero,
            'huella' => $version->contenido_hash,
            'declaracion' => $frases['declaracion'],
            'casilla' => $frases['casilla'],
            'anexo_nombre' => $version->anexo_nombre,
            'anexo_sha256' => $version->anexo_sha256,
            'anexo_visto_en' => $respuesta->anexo_visto_at
                ? $respuesta->anexo_visto_at->timezone('America/Lima')->format('d/m/Y H:i').' (hora de Perú)'
                : null,
            'canal' => $respuesta->canal,
            'ip' => $respuesta->ip,
        ];
    }
}
