import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import { showSuccess } from '@/utils/swal';

export default function ModalAssignInscripciones({
    show = false,
    onClose,
    subgrupo,
    inscripciones = [],
}) {
    const [search, setSearch] = useState('');
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        inscripcion_ids: [],
    });

    useEffect(() => {
        if (show) {
            setData('inscripcion_ids', []);
            setSearch('');
            clearErrors();
        }
    }, [show]);

    useEffect(() => {
        const availableIds = new Set(inscripciones.map((inscripcion) => inscripcion.id));

        setData((currentData) => ({
            ...currentData,
            inscripcion_ids: currentData.inscripcion_ids.filter((id) => availableIds.has(id)),
        }));
    }, [inscripciones]);

    const filteredInscripciones = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return inscripciones;

        return inscripciones.filter((inscripcion) =>
            inscripcion.hijo?.nombres?.toLowerCase().includes(term)
            || inscripcion.hijo?.doc_numero?.toLowerCase().includes(term)
            || inscripcion.user?.name?.toLowerCase().includes(term)
        );
    }, [inscripciones, search]);

    const toggleInscripcion = (id) => {
        setData('inscripcion_ids', data.inscripcion_ids.includes(id)
            ? data.inscripcion_ids.filter((inscripcionId) => inscripcionId !== id)
            : [...data.inscripcion_ids, id]);
    };

    const close = () => {
        reset();
        setSearch('');
        onClose();
    };

    const submit = (event) => {
        event.preventDefault();
        post(route('subgrupos.assign-inscripciones', subgrupo.id), {
            preserveScroll: true,
            onSuccess: () => {
                close();
                showSuccess('Asignación completada', 'Los participantes fueron asignados al subgrupo.');
            },
        });
    };

    return (
        <Modal show={show} onClose={close} maxWidth="2xl">
            <form onSubmit={submit} className="p-6">
                <div className="mb-5">
                    <h2 className="text-xl font-bold text-red-600">Asignar participantes</h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Selecciona inscripciones del grupo que todavía no tienen subgrupo.
                    </p>
                </div>

                <TextInput
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar por participante, documento o apoderado..."
                    className="w-full"
                />

                <div className="mt-4 max-h-72 overflow-y-auto rounded-md border border-gray-200">
                    {filteredInscripciones.length > 0 ? (
                        filteredInscripciones.map((inscripcion) => (
                            <label
                                key={inscripcion.id}
                                className="flex cursor-pointer items-start gap-3 border-b border-gray-100 p-3 last:border-b-0 hover:bg-gray-50"
                            >
                                <input
                                    type="checkbox"
                                    checked={data.inscripcion_ids.includes(inscripcion.id)}
                                    onChange={() => toggleInscripcion(inscripcion.id)}
                                    className="mt-1 rounded border-gray-300 text-red-600 focus:ring-red-500"
                                />
                                <span className="min-w-0">
                                    <span className="block text-sm font-medium text-gray-900">
                                        {inscripcion.hijo?.nombres}
                                    </span>
                                    <span className="block text-xs text-gray-500">
                                        {inscripcion.hijo?.doc_numero} · {inscripcion.user?.name}
                                    </span>
                                </span>
                            </label>
                        ))
                    ) : (
                        <p className="p-6 text-center text-sm text-gray-500">
                            {search ? 'No se encontraron participantes.' : 'Todas las inscripciones del grupo ya tienen subgrupo.'}
                        </p>
                    )}
                </div>

                <InputError message={errors.inscripcion_ids} className="mt-2" />

                <div className="mt-6 flex justify-end gap-3">
                    <SecondaryButton type="button" onClick={close}>Cancelar</SecondaryButton>
                    <PrimaryButton
                        type="submit"
                        disabled={processing || data.inscripcion_ids.length === 0}
                    >
                        {processing ? 'Asignando...' : `Asignar (${data.inscripcion_ids.length})`}
                    </PrimaryButton>
                </div>
            </form>
        </Modal>
    );
}
