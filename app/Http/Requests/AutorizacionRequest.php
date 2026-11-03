<?php

namespace App\Http\Requests;

use App\Models\Autorizacion;
use App\Services\AutorizacionTexto;
use Illuminate\Foundation\Http\FormRequest;

class AutorizacionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_admin === true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'titulo' => trim(strip_tags((string) $this->input('titulo', ''))),
            'detalle' => AutorizacionTexto::canonical((string) $this->input('detalle', '')),
            'si_no_autoriza' => trim(strip_tags((string) $this->input('si_no_autoriza', ''))),
        ]);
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
            'detalle' => ['required', 'string', 'max:20000', function (string $attribute, mixed $value, \Closure $fail): void {
                if (AutorizacionTexto::plano((string) $value) === '') {
                    $fail('Escribe el texto que leerá el padre.');
                }

                if (mb_strlen(AutorizacionTexto::plano((string) $value)) > 4000) {
                    $fail('El texto puede tener hasta 4000 caracteres, sin contar negritas ni títulos.');
                }
            }],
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
