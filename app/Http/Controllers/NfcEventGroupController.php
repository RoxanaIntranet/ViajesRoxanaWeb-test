<?php

namespace App\Http\Controllers;

use App\Models\NfcEventGroup;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NfcEventGroupController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:80']]);
        $validated['created_by'] = $request->user()->id;
        $validated['sort_order'] = ((int) NfcEventGroup::query()->max('sort_order')) + 1;
        NfcEventGroup::create($validated);

        return back()->with('success', 'Grupo de eventos creado.');
    }

    public function update(Request $request, NfcEventGroup $nfcEventGroup)
    {
        $nfcEventGroup->update($request->validate(['name' => ['required', 'string', 'max:80']]));

        return back()->with('success', 'Grupo de eventos renombrado.');
    }

    public function reorder(Request $request)
    {
        $validated = $request->validate([
            'group_ids' => ['required', 'array', 'min:1'],
            'group_ids.*' => ['required', 'integer', 'distinct', 'exists:nfc_event_groups,id'],
        ]);

        DB::transaction(function () use ($validated) {
            foreach ($validated['group_ids'] as $index => $id) {
                NfcEventGroup::query()->whereKey($id)->update(['sort_order' => $index + 1]);
            }
        });

        return back()->with('success', 'Orden de grupos actualizado.');
    }

    public function duplicate(Request $request, NfcEventGroup $nfcEventGroup)
    {
        $name = trim((string) $request->input('name')) ?: $nfcEventGroup->name.' (copia)';
        abort_if(mb_strlen($name) > 80, 422, 'El nombre es demasiado largo.');

        DB::transaction(function () use ($request, $nfcEventGroup, $name) {
            $copy = NfcEventGroup::create([
                'name' => $name,
                'sort_order' => ((int) NfcEventGroup::query()->max('sort_order')) + 1,
                'created_by' => $request->user()->id,
            ]);

            $nfcEventGroup->load('modes');
            foreach ($nfcEventGroup->modes as $index => $mode) {
                $copy->modes()->create([
                    'name' => $mode->name,
                    'type' => $mode->type,
                    'message' => $mode->message,
                    'color' => $mode->color,
                    'visibility' => $mode->visibility,
                    'sort_order' => $index + 1,
                    'is_active' => false,
                    'created_by' => $request->user()->id,
                ]);
            }
        });

        return back()->with('success', 'Grupo duplicado con todos sus eventos.');
    }

    public function destroy(NfcEventGroup $nfcEventGroup)
    {
        abort_if($nfcEventGroup->modes()->where('is_active', true)->exists(), 422, 'Desactiva el evento activo antes de eliminar este grupo.');
        $nfcEventGroup->delete();

        if (! NfcEventGroup::query()->exists()) {
            NfcEventGroup::create(['name' => 'General', 'sort_order' => 1]);
        }

        return back()->with('success', 'Grupo de eventos eliminado.');
    }
}
