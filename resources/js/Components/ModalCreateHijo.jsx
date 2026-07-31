import React, { useState } from 'react';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import { showSuccess, showError } from '@/utils/swal';

const initialData = {
    doc_tipo: 'DNI',
    doc_numero: '',
    fecha_nacimiento: '',
};

export default function ModalCreateHijo({
    show = false,
    onClose = () => {},
    onHijoCreated = () => {},
}) {
    const today = new Date().toISOString().split('T')[0];
    const [data, setData] = useState(initialData);
    const [step, setStep] = useState('search');
    const [participante, setParticipante] = useState(null);
    const [errors, setErrors] = useState({});
    const [searchError, setSearchError] = useState('');
    const [processing, setProcessing] = useState(false);

    const requestJson = async (url, payload) => {
        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
            },
            body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            const error = new Error(result.message || 'No se pudo procesar la solicitud.');
            error.errors = result.errors;
            throw error;
        }

        return result;
    };

    const handleSearch = async (event) => {
        event.preventDefault();
        const docNumero = data.doc_numero.trim();
        const localErrors = {};

        if (!docNumero) localErrors.doc_numero = 'Ingresa el número de documento.';
        if (!data.fecha_nacimiento) localErrors.fecha_nacimiento = 'Ingresa la fecha de nacimiento.';

        if (Object.keys(localErrors).length > 0) {
            setErrors(localErrors);
            return;
        }

        setProcessing(true);
        setErrors({});
        setSearchError('');

        try {
            const result = await requestJson(route('hijos.buscar-preinscripcion'), {
                ...data,
                doc_numero: docNumero,
            });
            setData((current) => ({ ...current, doc_numero: docNumero }));
            setParticipante(result.participante);
            setStep('confirm');
        } catch (error) {
            setErrors(error.errors || {});
            setSearchError(error.message);
        } finally {
            setProcessing(false);
        }
    };

    const handleLink = async () => {
        if (!participante) return;

        setProcessing(true);
        setErrors({});

        try {
            const result = await requestJson(route('hijos.vincular-preinscripcion'), {
                participante_id: participante.id,
                ...data,
            });
            showSuccess('¡Hijo vinculado!', 'Tu hijo ha sido vinculado exitosamente al viaje.');
            onHijoCreated(result.hijo);
            handleClose();
        } catch (error) {
            setErrors(error.errors || {});
            showError('No se pudo vincular', error.message);
        } finally {
            setProcessing(false);
        }
    };

    const handleBack = () => {
        setParticipante(null);
        setErrors({});
        setSearchError('');
        setStep('search');
    };

    const handleClose = () => {
        setData(initialData);
        setStep('search');
        setParticipante(null);
        setErrors({});
        setSearchError('');
        onClose();
    };

    return (
        <Modal show={show} onClose={handleClose} maxWidth="2xl">
            <div className="p-6 sm:p-8">
                <h2 className="text-2xl font-bold text-red-700">Vinculación del hijo</h2>
                <p className="mt-2 text-gray-700">
                    Ingresa los datos del documento y la fecha de nacimiento para vincular a tu hijo.
                </p>

                {step === 'search' ? (
                    <form onSubmit={handleSearch} className="mt-7 space-y-6">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            <div>
                                <InputLabel htmlFor="doc_tipo" value="Tipo de documento *" />
                                <select
                                    id="doc_tipo"
                                    name="doc_tipo"
                                    value={data.doc_tipo}
                                    onChange={(event) => setData({ ...data, doc_tipo: event.target.value })}
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                                >
                                    <option value="DNI">DNI</option>
                                    <option value="carnet_extranjeria">Carnet de Extranjería</option>
                                    <option value="pasaporte">Pasaporte</option>
                                </select>
                                <InputError message={errors.doc_tipo} className="mt-2" />
                            </div>

                            <div className="md:col-span-2">
                                <InputLabel htmlFor="doc_numero" value="Número de documento *" />
                                <TextInput
                                    id="doc_numero"
                                    name="doc_numero"
                                    value={data.doc_numero}
                                    onChange={(event) => setData({ ...data, doc_numero: event.target.value })}
                                    className="mt-1 block w-full"
                                    required
                                />
                                <InputError message={errors.doc_numero} className="mt-2" />
                            </div>
                        </div>

                        <div>
                            <InputLabel htmlFor="fecha_nacimiento" value="Fecha de nacimiento *" />
                            <TextInput
                                id="fecha_nacimiento"
                                name="fecha_nacimiento"
                                type="date"
                                value={data.fecha_nacimiento}
                                onChange={(event) => setData({ ...data, fecha_nacimiento: event.target.value })}
                                className="mt-1 block w-full"
                                max={today}
                                required
                            />
                            <InputError message={errors.fecha_nacimiento} className="mt-2" />
                        </div>

                        {searchError && <p className="text-sm font-medium text-red-600">{searchError}</p>}

                        <div className="flex justify-end border-t pt-5">
                            <PrimaryButton type="submit" disabled={processing}>
                                {processing ? 'Buscando...' : 'Continuar'}
                            </PrimaryButton>
                        </div>
                    </form>
                ) : (
                    <div className="mt-7">
                        <div className="rounded-r-2xl border-l-4 border-red-600 bg-red-50 p-5 shadow-md">
                            <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-sm sm:text-base">
                                <dt className="font-bold text-gray-900">Nombre:</dt>
                                <dd>{participante?.nombres}</dd>
                                <dt className="font-bold text-gray-900">Colegio:</dt>
                                <dd>{participante?.grupo || '—'}</dd>
                                <dt className="font-bold text-gray-900">Grado:</dt>
                                <dd>{participante?.grado || '—'}</dd>
                                <dt className="font-bold text-gray-900">Sección:</dt>
                                <dd>{participante?.seccion || '—'}</dd>
                                <dt className="font-bold text-gray-900">Viaje asignado:</dt>
                                <dd>{[participante?.viaje, participante?.destino].filter(Boolean).join(' · ') || '—'}</dd>
                            </dl>
                        </div>

                        <InputError message={errors.participante_id || errors.doc_numero} className="mt-4" />

                        <div className="mt-8 flex items-center justify-between border-t pt-5">
                            <SecondaryButton type="button" onClick={handleBack} disabled={processing}>
                                ← Volver
                            </SecondaryButton>
                            <PrimaryButton type="button" onClick={handleLink} disabled={processing}>
                                {processing ? 'Vinculando...' : 'Vincular'}
                            </PrimaryButton>
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
}