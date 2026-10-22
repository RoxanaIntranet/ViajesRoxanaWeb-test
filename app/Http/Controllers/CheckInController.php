<?php

namespace App\Http\Controllers;

use App\Actions\AssignPulseraAlumno;
use App\Actions\AssignPulseraMaleta;
use App\Actions\AssignSubgrupo;
use App\Models\Participante;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Redirect;

class CheckInController extends Controller
{
    public function __construct(
        private AssignSubgrupo $assignSubgrupo,
        private AssignPulseraAlumno $assignPulseraAlumno,
        private AssignPulseraMaleta $assignPulseraMaleta
    ) {}

    public function index(Request $request): RedirectResponse
    {
        $search = trim((string) $request->input('search'));

        return Redirect::route('Fichas-nfc.index', array_filter([
            'assign' => 1,
            'assign_search' => $search,
        ], fn ($value) => $value !== ''));
    }

    public function update(Request $request, Participante $participante)
    {
        $validated = $request->validate([
            'subgrupo_id' => ['required', 'integer', 'exists:subgrupos,id'],
            'pulsera_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
            'pulsera_maleta_id' => ['nullable', 'integer', 'exists:pulseras_nfc,id'],
            'equipaje_id' => ['nullable', 'integer', 'exists:equipajes,id'],
        ]);

        if (! empty($validated['pulsera_id'])
            && ! empty($validated['pulsera_maleta_id'])
            && (int) $validated['pulsera_id'] === (int) $validated['pulsera_maleta_id']) {
            throw ValidationException::withMessages([
                'pulsera_maleta_id' => 'Usa una etiqueta distinta para la maleta.',
            ]);
        }

        DB::transaction(function () use ($participante, $validated) {
            $participante = $this->assignSubgrupo->operationalParticipant(
                $participante->id,
                (int) $validated['subgrupo_id']
            );

            if (! empty($validated['pulsera_id'])) {
                $this->assignPulseraAlumno->toOperationalParticipant(
                    $participante,
                    (int) $validated['pulsera_id']
                );
            }

            if (! empty($validated['pulsera_maleta_id'])) {
                $this->assignPulseraMaleta->toOperationalParticipant(
                    $participante,
                    (int) $validated['pulsera_maleta_id'],
                    isset($validated['equipaje_id']) ? (int) $validated['equipaje_id'] : null
                );
            }
        });

        return back()->with('success', 'Asignación guardada correctamente.');
    }
}
