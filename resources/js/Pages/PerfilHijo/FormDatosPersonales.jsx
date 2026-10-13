import { useEffect, useMemo, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { UserRound } from 'lucide-react';
import {
    Field,
    FormFooter,
    FormSelect,
    FormTextarea,
    IdentitySummary,
    PhoneWithCountryInput,
    SectionCard,
} from '@/Pages/PerfilHijo/formUi';
import ContactosEmergencia from '@/Pages/PerfilHijo/ContactosEmergencia';
import { formatDateSafe } from '@/utils/dateUtils';
import { splitStoredPhone } from '@/utils/phoneCountry';
import {
    GENEROS,
    PAISES_ORIGEN,
    formatMissingHint,
    getInitials,
    hasCompleteEmergencyContact,
    hasFormError,
    normalizeContactosEmergencia,
    notifySaveFailed,
    telefonoCoincide,
} from '@/Pages/PerfilHijo/utils';

const CONTACTO_PHONE_PATTERN = /^\d{6,15}$/;

/** El celular se guarda con código (51912345678). El formulario lo muestra separado, como el familiar de aviso. */
function celularParaFormulario(celular, fallbackCountry = '51') {
    const split = splitStoredPhone(celular, fallbackCountry);

    return {
        celular: split.phone,
        celular_country_code: split.countryCode,
    };
}

function isEmptyContacto(contacto) {
    const nombre = String(contacto?.nombre || '').trim();
    const parentesco = String(contacto?.parentesco || '').trim();
    const telefono = String(contacto?.telefono || '').trim();

    return nombre === '' && parentesco === '' && telefono === '';
}

function firstErrorFieldId(fieldErrors) {
    if (fieldErrors.genero) return 'genero';
    if (fieldErrors.pais_origen) return 'pais_origen';
    if (fieldErrors.celular || fieldErrors.celular_country_code) return 'celular';
    if (fieldErrors.nombre) return 'contacto-nombre-0';
    if (fieldErrors.parentesco) return 'contacto-parentesco-0';
    if (fieldErrors.telefono) return 'contacto-telefono-0';
    if (fieldErrors.informacion_adicional) return 'informacion_adicional';

    return null;
}

function scrollToField(id) {
    if (!id) return;

    requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
}

export default function FormDatosPersonales({ hijo, onProgressChange }) {
    const { data, setData, post, processing, errors, transform } = useForm({
        genero: hijo?.genero || '',
        pais_origen: hijo?.pais_origen || 'Perú',
        ...celularParaFormulario(hijo?.celular),
        informacion_adicional: hijo?.informacion_adicional || '',
        contactos_emergencia: normalizeContactosEmergencia(hijo),
    });
    const [clientErrors, setClientErrors] = useState({});
    const [incompleteHint, setIncompleteHint] = useState(null);

    const { percentage, missingHint } = useMemo(() => {
        const hasEmergencyContact = hasCompleteEmergencyContact(data.contactos_emergencia);

        return {
            percentage: hasEmergencyContact ? 100 : 0,
            missingHint: hasEmergencyContact ? null : formatMissingHint(['familiar de aviso']),
        };
    }, [data.contactos_emergencia]);

    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    transform((formData) => ({
        genero: formData.genero,
        pais_origen: formData.pais_origen,
        celular: formData.celular,
        celular_country_code: formData.celular_country_code,
        informacion_adicional: formData.informacion_adicional,
        contactos_emergencia: hasCompleteEmergencyContact(formData.contactos_emergencia)
            ? formData.contactos_emergencia.slice(0, 1)
            : [],
    }));

    const handleSubmit = (e) => {
        e.preventDefault();
        setIncompleteHint(null);

        const contactos = Array.isArray(data.contactos_emergencia) ? data.contactos_emergencia : [];
        const contacto = contactos[0] || {};
        const nombre = String(contacto.nombre || '').trim();
        const parentesco = String(contacto.parentesco || '').trim();
        const telefono = String(contacto.telefono || '').trim();
        const celular = String(data.celular || '').trim();
        const fieldErrors = {};

        if (celular !== '' && !CONTACTO_PHONE_PATTERN.test(celular)) {
            fieldErrors.celular = 'El celular debe tener solo números. Ejemplo: 912345678.';
        }

        if (!isEmptyContacto(contacto)) {
            if (nombre === '') {
                fieldErrors.nombre = 'Escribe el nombre y el apellido.';
            }
            if (parentesco === '') {
                fieldErrors.parentesco = 'Elige quién es para el estudiante.';
            }
            if (telefono === '') {
                fieldErrors.telefono = 'Falta el teléfono.';
            } else if (!CONTACTO_PHONE_PATTERN.test(telefono)) {
                fieldErrors.telefono = 'El teléfono debe tener solo números. Ejemplo: 987654321.';
            }
        }

        if (telefono !== '' && telefonoCoincide(contacto.telefono, hijo?.padre?.phone, contacto.telefono_country_code)) {
            fieldErrors.telefono = 'Ese número es el tuyo. Pon el de otro familiar.';
        }

        if ((data.informacion_adicional || '').length > 1000) {
            fieldErrors.informacion_adicional = 'Este texto no debe superar los 1000 caracteres.';
        }

        if (Object.keys(fieldErrors).length > 0) {
            setClientErrors(fieldErrors);
            scrollToField(firstErrorFieldId(fieldErrors));
            return;
        }

        setClientErrors({});

        const savingIncomplete = isEmptyContacto(contacto);

        post(route('perfil.hijo.update', hijo.id), {
            onSuccess: (response) => {
                // Completo: el servidor manda al dashboard o a Welcome. Solo sincronizamos si se quedó aquí.
                if (!savingIncomplete) {
                    return;
                }

                setIncompleteHint('Falta el teléfono de un familiar para completar esto.');

                if (response?.props?.flash?.hijo) {
                    const hijoActualizado = response.props.flash.hijo;
                    setData((prevData) => ({
                        ...prevData,
                        genero: hijoActualizado.genero ?? prevData.genero,
                        pais_origen: hijoActualizado.pais_origen || prevData.pais_origen,
                        ...celularParaFormulario(
                            hijoActualizado.celular,
                            prevData.celular_country_code
                        ),
                        informacion_adicional: hijoActualizado.informacion_adicional || prevData.informacion_adicional,
                        contactos_emergencia: normalizeContactosEmergencia(hijoActualizado),
                    }));
                }
            },
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['celular', 'celular_country_code'])) {
                    scrollToField('celular');
                    return;
                }

                if (hasFormError(formErrors, ['contactos_emergencia'])) {
                    const phoneError = Object.keys(formErrors || {}).some((key) => key.includes('telefono'));
                    scrollToField(phoneError ? 'contacto-telefono-0' : 'contacto-nombre-0');
                    return;
                }

                if (hasFormError(formErrors, ['informacion_adicional'])) {
                    scrollToField('informacion_adicional');
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const documento = [hijo?.doc_tipo || 'DNI', hijo?.doc_numero].filter(Boolean).join(' ');
    const fechaNacimiento = hijo?.fecha_nacimiento
        ? formatDateSafe(hijo.fecha_nacimiento, 'es-PE')
        : '';

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <IdentitySummary
                name={hijo?.nombres || 'Estudiante'}
                document={documento}
                birthDate={fechaNacimiento}
                initials={getInitials(hijo?.nombres)}
            />

            <SectionCard
                title="Completa sus datos"
            >
                <Field label="Género" htmlFor="genero" optional error={clientErrors.genero || errors.genero}>
                    <FormSelect
                        id="genero"
                        value={data.genero}
                        onChange={(e) => setData('genero', e.target.value)}
                    >
                        <option value="">Seleccionar</option>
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
                    label="Celular del estudiante"
                    htmlFor="celular"
                    optional
                    hint="El alumno recibirá notificaciones sobre el recorrido y las actividades del viaje."
                    error={clientErrors.celular || errors.celular || errors.celular_country_code}
                >
                    <PhoneWithCountryInput
                        id="celular"
                        countryCode={data.celular_country_code || '51'}
                        phone={data.celular}
                        placeholder="912 345 678"
                        onChange={({ telefono_country_code, telefono }) => {
                            // El componente habla en claves del familiar; aquí son el celular del estudiante.
                            setData({
                                ...data,
                                celular_country_code: telefono_country_code,
                                celular: telefono,
                            });
                        }}
                    />
                </Field>
            </SectionCard>

            <ContactosEmergencia
                contactos={data.contactos_emergencia}
                padre={hijo?.padre}
                estudianteNombre={hijo?.nombres}
                errors={errors}
                clientErrors={clientErrors}
                onChange={(contactos) => {
                    setClientErrors({});
                    setIncompleteHint(null);
                    setData('contactos_emergencia', contactos);
                }}
            />

            <SectionCard title="Indicación para una emergencia">
                <Field
                    label="Información adicional"
                    htmlFor="informacion_adicional"
                    optional
                    hint="No escribas alergias ni medicinas. Eso va en la ficha médica."
                    error={clientErrors.informacion_adicional || errors.informacion_adicional}
                >
                    <FormTextarea
                        id="informacion_adicional"
                        rows="3"
                        value={data.informacion_adicional}
                        onChange={(e) => setData('informacion_adicional', e.target.value)}
                        placeholder="Ejemplo: Llamar primero a Rosa, la abuela."
                    />
                </Field>
            </SectionCard>

            <FormFooter processing={processing} hint={incompleteHint} />
        </form>
    );
}
