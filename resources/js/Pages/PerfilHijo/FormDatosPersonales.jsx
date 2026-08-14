import { useEffect, useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import { Field, FormCard, FormFooter, FormInput, FormSelect, FormTextarea, LockedInput, } from '@/Pages/PerfilHijo/formUi';
import { Button } from '@/Components/ui';
import { formatDateSafe } from '@/utils/dateUtils';
import {
    calculateAge,
    formatMissingHint,
    GENEROS,
    hasFormError,
    notifyError,
    notifyPerfilSaved,
    notifySaveFailed,
    notifyWarning,
    PAISES_ORIGEN,
} from '@/Pages/PerfilHijo/utils';

export default function FormDatosPersonales({ hijo, onProgressChange }) {
    const { data, setData, post, processing, errors } = useForm({
        nombres: hijo?.nombres || '',
        doc_tipo: hijo?.doc_tipo || '',
        doc_numero: hijo?.doc_numero || '',
        fecha_nacimiento: hijo?.fecha_nacimiento || '',
        foto: hijo?.foto || '',
        informacion_adicional: hijo?.informacion_adicional || '',
        nums_emergencia: Array.isArray(hijo?.nums_emergencia) ? hijo.nums_emergencia : [],
        genero: hijo?.genero || '',
        pais_origen: hijo?.pais_origen || 'Perú',
        celular: hijo?.celular || '',
    });

    const { percentage, missingHint } = useMemo(() => {
        const emergencyNumbers = Array.isArray(data.nums_emergencia) ? data.nums_emergencia : [];
        const hasEmergencyContact = emergencyNumbers.some(
            (number) => number && String(number).trim() !== ''
        );

        return {
            percentage: hasEmergencyContact ? 100 : 0,
            missingHint: hasEmergencyContact ? null : formatMissingHint(['contacto de emergencia']),
        };
    }, [data.nums_emergencia]);

    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    const handleSubmit = (e) => {
        e.preventDefault();

        const emergencyNumbers = Array.isArray(data.nums_emergencia) ? data.nums_emergencia : [];
        const filledNumbers = emergencyNumbers.filter((number) => number && String(number).trim() !== '');
        const phonePattern = /^[\d\s+\-()]+$/;
        const hasInvalidPhone = filledNumbers.some((number) => !phonePattern.test(String(number).trim()));

        if (hasInvalidPhone) {
            notifyError(
                'Error en contactos de emergencia',
                'Verifica que los datos de tus contactos estén completos y correctos.'
            );
            return;
        }

        if ((data.celular || '').trim() !== '' && !phonePattern.test(String(data.celular).trim())) {
            notifyError(
                'Celular del alumno inválido',
                'Verifica que el celular del alumno solo contenga números.'
            );
            return;
        }

        if ((data.informacion_adicional || '').length > 1000) {
            notifyError(
                'Texto demasiado largo',
                'La información adicional no debe superar los 1000 caracteres.'
            );
            return;
        }

        if (filledNumbers.length === 0) {
            notifyWarning(
                'Falta el contacto de emergencia',
                'Puedes guardar ahora, pero el perfil quedará incompleto hasta agregar un número.'
            );
        }

        post(route('perfil.hijo.update', hijo.id), {
            onSuccess: (response) => {
                notifyPerfilSaved();

                if (response?.props?.flash?.hijo) {
                    const hijoActualizado = response.props.flash.hijo;
                    setData((prevData) => ({
                        ...prevData,
                        nombres: hijoActualizado.nombres || prevData.nombres,
                        doc_tipo: hijoActualizado.doc_tipo || prevData.doc_tipo,
                        doc_numero: hijoActualizado.doc_numero || prevData.doc_numero,
                        fecha_nacimiento: hijoActualizado.fecha_nacimiento || prevData.fecha_nacimiento,
                        foto: hijoActualizado.foto || prevData.foto,
                        informacion_adicional: hijoActualizado.informacion_adicional || prevData.informacion_adicional,
                        nums_emergencia: Array.isArray(hijoActualizado.nums_emergencia)
                            ? hijoActualizado.nums_emergencia
                            : prevData.nums_emergencia,
                        genero: hijoActualizado.genero ?? prevData.genero,
                        pais_origen: hijoActualizado.pais_origen || prevData.pais_origen,
                        celular: hijoActualizado.celular ?? prevData.celular,
                    }));
                }
            },
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['nums_emergencia'])) {
                    notifyError(
                        'Error en contactos de emergencia',
                        'Verifica que los datos de tus contactos estén completos y correctos.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['celular'])) {
                    notifyError(
                        'Celular del alumno inválido',
                        'Verifica que el celular del alumno solo contenga números.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['informacion_adicional'])) {
                    notifyError(
                        'Texto demasiado largo',
                        'La información adicional no debe superar los 1000 caracteres.'
                    );
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const addEmergencyNumber = () => {
        if (data.nums_emergencia.length >= 2) {
            notifyWarning(
                'Límite de contactos alcanzado',
                'Ya tienes registrados los 2 contactos de emergencia permitidos.'
            );
            return;
        }

        setData('nums_emergencia', [...data.nums_emergencia, '']);
    };

    const updateEmergencyNumber = (index, value) => {
        const newNumbers = [...data.nums_emergencia];
        newNumbers[index] = value;
        setData('nums_emergencia', newNumbers);
    };

    const removeEmergencyNumber = (index) => {
        setData(
            'nums_emergencia',
            data.nums_emergencia.filter((_, i) => i !== index)
        );
    };

    return (
        <form onSubmit={handleSubmit}>
            <FormCard>
                <div className="space-y-8">
                    <section>
                        <h3 className="mb-4 text-lg font-bold text-gray-900">Datos del estudiante</h3>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <Field label="Nombres y apellidos" htmlFor="nombres" error={errors.nombres}>
                                <LockedInput id="nombres" value={data.nombres} />
                            </Field>
                            <Field label="Documento" htmlFor="doc_numero" error={errors.doc_numero}>
                                <LockedInput
                                    id="doc_numero"
                                    value={[data.doc_tipo || 'DNI', data.doc_numero].filter(Boolean).join(' ')}
                                />
                            </Field>
                            <Field label="Fecha de nacimiento" htmlFor="fecha_nacimiento" error={errors.fecha_nacimiento}>
                                <LockedInput
                                    id="fecha_nacimiento"
                                    value={data.fecha_nacimiento ? formatDateSafe(data.fecha_nacimiento) : ''}
                                />
                            </Field>
                            <Field label="Edad calculada">
                                <LockedInput
                                    value={calculateAge(data.fecha_nacimiento) || '—'}
                                    rightElement={null}
                                />
                            </Field>
                        </div>

                        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Field label="Género" htmlFor="genero" optional error={errors.genero}>
                                <FormSelect
                                    id="genero"
                                    value={data.genero}
                                    onChange={(e) => setData('genero', e.target.value)}
                                >
                                    <option value="">Seleccionar género</option>
                                    {GENEROS.map((genero) => (
                                        <option key={genero.value} value={genero.value}>
                                            {genero.label}
                                        </option>
                                    ))}
                                </FormSelect>
                            </Field>
                            <Field label="País de origen" htmlFor="pais_origen" error={errors.pais_origen}>
                                <FormSelect
                                    id="pais_origen"
                                    value={data.pais_origen}
                                    onChange={(e) => setData('pais_origen', e.target.value)}
                                >
                                    {PAISES_ORIGEN.map((pais) => (
                                        <option key={pais} value={pais}>
                                            {pais}
                                        </option>
                                    ))}
                                </FormSelect>
                            </Field>
                            <Field
                                label="Celular del alumno"
                                htmlFor="celular"
                                info="Número personal del alumno para contactarlo durante el viaje."
                                error={errors.celular}
                            >
                                <FormInput
                                    id="celular"
                                    type="tel"
                                    value={data.celular}
                                    onChange={(e) => setData('celular', e.target.value)}
                                    placeholder="912 345 678"
                                />
                            </Field>
                        </div>
                    </section>

                    <section>
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                            <h3 className="text-lg font-bold text-gray-900">Contactos de emergencia</h3>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={addEmergencyNumber}
                                className="ml-auto"
                            >
                                {data.nums_emergencia.length >= 2 ? 'Máximo 2 números' : '+ Agregar número'}
                            </Button>
                        </div>
                        <p className="mb-4 text-sm text-gray-500">
                            Puedes agregar hasta 2 números de contacto para emergencias.
                        </p>

                        <div className="space-y-4">
                            {data.nums_emergencia.length === 0 && (
                                <p className="rounded-input bg-surface-input px-4 py-6 text-center text-sm italic text-gray-500">
                                    No hay números de emergencia registrados.
                                </p>
                            )}

                            {data.nums_emergencia.map((numero, index) => (
                                <div key={index} className="flex items-end gap-3">
                                    <div className="flex-1">
                                        <Field label={`Contacto ${index + 1}`}>
                                            <FormInput
                                                type="text"
                                                value={numero}
                                                onChange={(e) => updateEmergencyNumber(index, e.target.value)}
                                                placeholder="Número de teléfono"
                                            />
                                        </Field>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeEmergencyNumber(index)}
                                        className="mb-1 rounded-input bg-red-50 px-3 py-3 text-brand hover:bg-red-100"
                                    >
                                        X
                                    </button>
                                </div>
                            ))}
                        </div>
                    </section>

                    <Field
                        label="Indicaciones adicionales para una emergencia"
                        htmlFor="informacion_adicional"
                        optional
                        error={errors.informacion_adicional}
                    >
                        <FormTextarea
                            id="informacion_adicional"
                            rows="4"
                            value={data.informacion_adicional}
                            onChange={(e) => setData('informacion_adicional', e.target.value)}
                            placeholder="Cualquier información adicional relevante sobre tu hijo..."
                        />
                    </Field>
                </div>
            </FormCard>

            <FormFooter updatedAt={hijo?.updated_at} processing={processing} />
        </form>
    );
}
