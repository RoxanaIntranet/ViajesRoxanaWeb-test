<?php

namespace App\Http\Requests;

use App\Models\Autorizacion;
use Illuminate\Foundation\Http\FormRequest;

class AutorizacionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_admin === true;
    }

    public function rules(): array
    {
        $autorizacion = $this->route('autorizacion');
        $publicada = $autorizacion instanceof Autorizacion
            && $autorizacion->estado === Autorizacion::PUBLICADA;

        return [
            'grupo_id' => [$publicada ? 'nullable' : 'required', 'integer', 'exists:grupos,id'],
            'subgrupo_ids' => ['nullable', 'array'],
            'subgrupo_ids.*' => ['integer', 'exists:subgrupos,id'],
            'titulo' => ['required', 'string', 'max:80'],
            'detalle' => ['required', 'string', 'max:4000'],
            'si_no_autoriza' => ['nullable', 'string', 'max:280'],
            'fecha_limite' => ['nullable', 'date'],
        ];
    }

    public function attributes(): array
    {
        return [
            'grupo_id' => 'grupo',
            'subgrupo_ids' => 'subgrupos',
            'titulo' => 'título',
            'detalle' => 'texto',
            'si_no_autoriza' => 'si no autoriza',
            'fecha_limite' => 'fecha límite',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function datos(): array
    {
        $datos = $this->validated();
        $datos['fecha_limite'] = $datos['fecha_limite'] ?? null;

        return $datos;
    }
}
