<?php

namespace App\Http\Requests;

use App\Models\Autorizacion;
use App\Services\AutorizacionTexto;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

class AutorizacionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->is_admin === true;
    }

    protected function prepareForValidation(): void
    {
        $finalidad = Autorizacion::normalizarFinalidad($this->input('finalidad'));
        $eliminaCuenta = $finalidad === Autorizacion::ELIMINAR_CUENTA;

        $this->merge([
            'titulo' => trim(strip_tags((string) $this->input('titulo', ''))),
            'detalle' => AutorizacionTexto::canonical((string) $this->input('detalle', '')),
            // Eliminar cuenta solo lleva el mensaje. No hay PDF ni frase de "si no autoriza".
            'si_no_autoriza' => $eliminaCuenta ? '' : trim(strip_tags((string) $this->input('si_no_autoriza', ''))),
            'finalidad' => $finalidad,
            'quitar_anexo' => $eliminaCuenta || $this->boolean('quitar_anexo'),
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
            'finalidad' => ['required', Rule::in([Autorizacion::PARTICIPACION, Autorizacion::CONFORMIDAD, Autorizacion::ELIMINAR_CUENTA])],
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
            'quitar_anexo' => ['nullable', 'boolean'],
            'anexo' => ['nullable', 'file', 'max:5120', function (string $attribute, mixed $value, \Closure $fail): void {
                if (! $value instanceof UploadedFile) {
                    return;
                }

                $nombre = strtolower($value->getClientOriginalName());

                if (! str_ends_with($nombre, '.pdf')) {
                    $fail('El documento tiene que ser un PDF.');

                    return;
                }

                $cabecera = file_get_contents($value->getRealPath(), false, null, 0, 5);

                if ($cabecera !== '%PDF-') {
                    $fail('El archivo no es un PDF válido.');
                }
            }],
        ];
    }

    public function attributes(): array
    {
        return [
            'grupo_id' => 'grupo',
            'subgrupo_ids' => 'subgrupos',
            'finalidad' => 'tipo de respuesta',
            'titulo' => 'título',
            'detalle' => 'texto',
            'si_no_autoriza' => 'si no autoriza',
            'fecha_limite' => 'fecha límite',
            'anexo' => 'documento',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function datos(): array
    {
        $datos = $this->validated();
        unset($datos['anexo']);
        $datos['fecha_limite'] = $datos['fecha_limite'] ?? null;
        $datos['quitar_anexo'] = (bool) ($datos['quitar_anexo'] ?? false);

        return $datos;
    }

    public function anexo(): ?UploadedFile
    {
        if ($this->input('finalidad') === Autorizacion::ELIMINAR_CUENTA) {
            return null;
        }

        $archivo = $this->file('anexo');

        return $archivo instanceof UploadedFile ? $archivo : null;
    }
}
