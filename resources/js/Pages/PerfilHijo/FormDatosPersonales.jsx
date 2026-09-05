import { useEffect, useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import { Field, FormCard, FormFooter, FormInput, FormSelect, FormTextarea, LockedInput, } from '@/Pages/PerfilHijo/formUi';
import ContactosEmergencia from '@/Pages/PerfilHijo/ContactosEmergencia';
import { formatDateSafe } from '@/utils/dateUtils';
import {
    calculateAge,
    formatMissingHint,
    GENEROS,
    hasCompleteEmergencyContact,
    hasFormError,
    normalizeContactosEmergencia,
    notifyError,
    notifyPerfilSaved,
    notifySaveFailed,
    notifyWarning,
    PAISES_ORIGEN,
    telefonoCoincide,
} from '@/Pages/PerfilHijo/utils';

export default function FormDatosPersonales({ hijo, onProgressChange }) {
    const { data, setData, post, processing, errors } = useForm({
        nombres: hijo?.nombres || '',
        doc_tipo: hijo?.doc_tipo || '',
        doc_numero: hijo?.doc_numero || '',
        fecha_nacimiento: hijo?.fecha_nacimiento || '',
        foto: hijo?.foto || '',
        informacion_adicional: hijo?.informacion_adicional || '',
        contactos_emergencia: normalizeContactosEmergencia(hijo),
        genero: hijo?.genero || '',
        pais_origen: hijo?.pais_origen || 'Perú',
        celular: hijo?.celular || '',
    });

    const { percentage, missingHint } = useMemo(() => {
        const hasEmergencyContact = hasCompleteEmergencyContact(data.contactos_emergencia);

        return {
            percentage: hasEmergencyContact ? 100 : 0,
            missingHint: hasEmergencyContact ? null : formatMissingHint(['contacto de emergencia']),
        };
    }, [data.contactos_emergencia]);

    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    const handleSubmit = (e) => {
        e.preventDefault();

        const contactos = Array.isArray(data.contactos_emergencia) ? data.contactos_emergencia : [];
        const contactoPhonePattern = /^\d{6,15}$/;
        const celularPattern = /^[\d\s+\-()]+$/;
        const hasInvalidPhone = contactos.some((contacto) => {
            const telefono = String(contacto.telefono || '').trim();
            return telefono !== '' && !contactoPhonePattern.test(telefono);
        });
        const usaTelefonoDelPadre = contactos.some((contacto) =>
            telefonoCoincide(contacto.telefono, hijo?.padre?.phone, contacto.telefono_country_code)
        );
        const hasIncompleteContact = contactos.some((contacto) => {
            const nombre = String(contacto.nombre || '').trim();
            const parentesco = String(contacto.parentesco || '').trim();
            const telefono = String(contacto.telefono || '').trim();
            const filled = [nombre, parentesco, telefono].filter(Boolean).length;
            return filled > 0 && filled < 3;
        });

        if (hasInvalidPhone || hasIncompleteContact) {
            notifyError(
                'Error en contactos de emergencia',
                'Verifica que los datos de tus contactos estén completos y correctos.'
            );
            return;
        }

        if (usaTelefonoDelPadre) {
            notifyError(
                'Ese número ya está en tu cuenta',
                'Los contactos de emergencia deben ser otros familiares. Tú ya recibirás los avisos como padre o apoderado.'
            );
            return;
        }

        if ((data.celular || '').trim() !== '' && !celularPattern.test(String(data.celular).trim())) {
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

        if (!hasCompleteEmergencyContact(contactos)) {
            notifyWarning(
                'Falta el contacto de emergencia',
                'Puedes guardar ahora, pero el perfil quedará incompleto hasta agregar un contacto.'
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
                        contactos_emergencia: normalizeContactosEmergencia(hijoActualizado),
                        genero: hijoActualizado.genero ?? prevData.genero,
                        pais_origen: hijoActualizado.pais_origen || prevData.pais_origen,
                        celular: hijoActualizado.celular ?? prevData.celular,
                    }));
                }
            },
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['contactos_emergencia'])) {
                    notifyError(
                        'Error en contactos de emergencia',
                        'Verifica que los datos de tus contactos estén completos y correctos.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['celular'])) {
                    notifyError(
                        'Celular del alumno inválido',
                        'Verifica que el celular del alumno solo admite números.'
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
                                info="Se usará solo para comunicaciones relacionadas con el viaje."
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

                    <ContactosEmergencia
                        contactos={data.contactos_emergencia}
                        padre={hijo?.padre}
                        errors={errors}
                        onChange={(contactos) => setData('contactos_emergencia', contactos)}
                    />

                    <Field
                        label="Indicaciones adicionales para una emergencia"
                        htmlFor="informacion_adicional"
                        optional
                        error={errors.informacion_adicional}
                    >
                        <p className="mt-1 text-sm text-gray-500">
                        No repitas alergias, medicamentos o restricciones registradas en las fichas correspondientes.
                        </p>
                        <FormTextarea
                            id="informacion_adicional"
                            rows="4"
                            value={data.informacion_adicional}
                            onChange={(e) => setData('informacion_adicional', e.target.value)}
                            placeholder="Ejemplo: llamar primero a María López."
                        />
                    </Field>
                </div>
            </FormCard>

            <FormFooter updatedAt={hijo?.updated_at} processing={processing} />
        </form>
    );
}
