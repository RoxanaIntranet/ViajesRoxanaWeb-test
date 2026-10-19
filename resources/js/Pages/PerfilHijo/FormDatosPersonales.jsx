import { useEffect, useMemo, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
<<<<<<< HEAD
    AlertCircle,
    FileText,
    Info,
    LoaderCircle,
    Save,
    Smartphone,
} from 'lucide-react';
import ContactosEmergencia from '@/Pages/PerfilHijo/ContactosEmergencia';
import './formDatosPersonales.css';
=======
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
>>>>>>> origin/test
import {
    formatMissingHint,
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
<<<<<<< HEAD
    const contactError = Object.keys(fieldErrors).find((key) => key.startsWith('contactos_emergencia.'));
    if (contactError) {
        const [, index, field] = contactError.split('.');
        return `contacto-${field}-${index}`;
    }
    if (fieldErrors.celular) return 'celular';
=======
    if (fieldErrors.genero) return 'genero';
    if (fieldErrors.pais_origen) return 'pais_origen';
    if (fieldErrors.celular || fieldErrors.celular_country_code) return 'celular';
>>>>>>> origin/test
    if (fieldErrors.nombre) return 'contacto-nombre-0';
    if (fieldErrors.parentesco) return 'contacto-parentesco-0';
    if (fieldErrors.telefono) return 'contacto-telefono-0';
    if (fieldErrors.informacion_adicional) return 'informacion_adicional';
    return null;
}

function scrollToField(id) {
    if (!id) return;
    requestAnimationFrame(() => {
        const field = document.getElementById(id);
        field?.focus({ preventScroll: true });
        field?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'center',
        });
    });
}

// Piezas visuales locales. No modifican el funcionamiento de Inertia ni del backend.
function SectionHeading({ icon: Icon, title, subtitle, badge }) {
    return (
        <div className="mb-5 flex min-w-0 items-start gap-3 sm:mb-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold leading-6 tracking-tight text-slate-900 sm:text-[17px]">
                    {title}
                </h2>
                {subtitle && (
                    <p className="vrx-subtitle mt-1">{subtitle}</p>
                )}
            </div>
            {badge && (
                <span className="hidden shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500 sm:inline-flex">
                    {badge}
                </span>
            )}
        </div>
    );
}

function FormField({ label, id, optional = false, hint, error, children }) {
    return (
        <div className="min-w-0">
            <label htmlFor={id} className="mb-2 block text-[13px] font-semibold text-slate-800 sm:text-sm">
                {label}
                {optional && <span className="ml-1 font-normal text-slate-400">(opcional)</span>}
            </label>
            {children}
            {error ? (
                <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-red-600">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {error}
                </p>
            ) : hint ? (
                <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-slate-500">{hint}</p>
            ) : null}
        </div>
    );
}

const inputClass =
    'block h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm shadow-slate-100/40 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100 disabled:opacity-60';

export default function FormDatosPersonales({ hijo, onProgressChange }) {
<<<<<<< HEAD
    const { data, setData, post, processing, errors, transform, isDirty, recentlySuccessful, defaults } = useForm({
        celular: hijo?.celular || '',
=======
    const { data, setData, post, processing, errors, transform } = useForm({
        genero: hijo?.genero || '',
        pais_origen: hijo?.pais_origen || 'Perú',
        ...celularParaFormulario(hijo?.celular),
>>>>>>> origin/test
        informacion_adicional: hijo?.informacion_adicional || '',
        contactos_emergencia: normalizeContactosEmergencia(hijo),
    });
    const [clientErrors, setClientErrors] = useState({});
    const [incompleteHint, setIncompleteHint] = useState(null);

    const { percentage, missingHint } = useMemo(() => {
        const contacto = data.contactos_emergencia?.[0] || {};
        const telefono = String(contacto.telefono || '').trim();

        const campos = [
            {
                label: 'nombre del familiar de aviso',
                completo: String(contacto.nombre || '').trim() !== '',
            },
            {
                label: 'parentesco del familiar',
                completo: String(contacto.parentesco || '').trim() !== '',
            },
            {
                label: 'teléfono del familiar',
                completo: CONTACTO_PHONE_PATTERN.test(telefono) &&
                    !telefonoCoincide(
                        telefono,
                        hijo?.padre?.phone,
                        contacto.telefono_country_code
                    ),
            },
        ];

        const completados = campos.filter((campo) => campo.completo).length;
        const pendientes = campos
            .filter((campo) => !campo.completo)
            .map((campo) => campo.label);

        return {
            percentage: Math.round((completados / campos.length) * 100),
            missingHint: pendientes.length ? formatMissingHint(pendientes) : null,
        };
    }, [
        data.contactos_emergencia,
        hijo?.padre?.phone,
    ]);
    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    // Solo enviamos los campos que el familiar puede actualizar aquí.
    transform((formData) => ({
        celular: formData.celular,
        celular_country_code: formData.celular_country_code,
        informacion_adicional: formData.informacion_adicional,
        contactos_emergencia: formData.contactos_emergencia
            .filter((contacto) => !isEmptyContacto(contacto))
            .map((contacto) => ({ ...contacto, recibe_notificaciones: true })),
    }));

    const handleSubmit = (e) => {
        e.preventDefault();
        if (processing) return;
        setIncompleteHint(null);

        const contactos = Array.isArray(data.contactos_emergencia) ? data.contactos_emergencia : [];
        const celular = String(data.celular || '').trim();
        const fieldErrors = {};

<<<<<<< HEAD
        if (celular !== '' && (!CELULAR_PATTERN.test(celular) || !/\d/.test(celular))) {
            fieldErrors.celular = 'Ingrese un teléfono válido. Puede incluir +, espacios, guiones o paréntesis.';
=======
        if (celular !== '' && !CONTACTO_PHONE_PATTERN.test(celular)) {
            fieldErrors.celular = 'El celular debe tener solo números. Ejemplo: 912345678.';
>>>>>>> origin/test
        }

        contactos.forEach((contacto, index) => {
            if (isEmptyContacto(contacto)) return;
            const prefix = `contactos_emergencia.${index}`;
            const nombre = String(contacto.nombre || '').trim();
            const parentesco = String(contacto.parentesco || '').trim();
            const telefono = String(contacto.telefono || '').trim();
            if (!nombre) fieldErrors[`${prefix}.nombre`] = 'Escriba el nombre y apellido.';
            if (!parentesco) fieldErrors[`${prefix}.parentesco`] = 'Elija el parentesco.';
            if (!telefono) fieldErrors[`${prefix}.telefono`] = 'Falta el teléfono.';
            else if (!CONTACTO_PHONE_PATTERN.test(telefono)) fieldErrors[`${prefix}.telefono`] = 'Use solo números: 6 a 15 dígitos.';
            else if (telefonoCoincide(telefono, hijo?.padre?.phone, contacto.telefono_country_code)) fieldErrors[`${prefix}.telefono`] = 'Este número ya recibe avisos por la cuenta principal.';
            else if (contactos.slice(0, index).some((other) => telefonoCoincide(telefono, other.telefono, contacto.telefono_country_code, other.telefono_country_code))) fieldErrors[`${prefix}.telefono`] = 'Este teléfono ya está en otro contacto.';
        });

        if ((data.informacion_adicional || '').length > 1000) {
            fieldErrors.informacion_adicional = 'Este texto no debe superar los 1000 caracteres.';
        }

        if (Object.keys(fieldErrors).length > 0) {
            setClientErrors(fieldErrors);
            scrollToField(firstErrorFieldId(fieldErrors));
            return;
        }

        setClientErrors({});
        const savingIncomplete = !contactos.some((contacto) => !isEmptyContacto(contacto));

        post(route('perfil.hijo.update', hijo.id), {
            onSuccess: (response) => {
                // Si el perfil está completo, el servidor conserva su redirección original.
                if (!savingIncomplete) {
                    defaults();
                    return;
                }

                setIncompleteHint('Añade un familiar de aviso para completar el perfil.');
                if (response?.props?.flash?.hijo) {
                    const hijoActualizado = response.props.flash.hijo;
<<<<<<< HEAD
                    const savedData = {
                        ...data,
                        celular: hijoActualizado.celular ?? data.celular,
                        informacion_adicional: hijoActualizado.informacion_adicional ?? data.informacion_adicional,
=======
                    setData((prevData) => ({
                        ...prevData,
                        genero: hijoActualizado.genero ?? prevData.genero,
                        pais_origen: hijoActualizado.pais_origen || prevData.pais_origen,
                        ...celularParaFormulario(
                            hijoActualizado.celular,
                            prevData.celular_country_code
                        ),
                        informacion_adicional: hijoActualizado.informacion_adicional || prevData.informacion_adicional,
>>>>>>> origin/test
                        contactos_emergencia: normalizeContactosEmergencia(hijoActualizado),
                    };
                    setData(savedData);
                    defaults(savedData);
                } else {
                    defaults();
                }
            },
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['celular', 'celular_country_code'])) {
                    scrollToField('celular');
                    return;
                }
                if (hasFormError(formErrors, ['contactos_emergencia'])) {
                    scrollToField(firstErrorFieldId(formErrors) || 'contacto-nombre-0');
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

    return (
        <form onSubmit={handleSubmit} className="vrx-perfil mx-auto w-full max-w-[820px] pb-5">
            <div className="vrx-layout">
                <div className="vrx-main min-w-0 space-y-4 sm:space-y-5">
            <section aria-labelledby="telefono-menor" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/30 sm:p-6">
                <div id="telefono-menor">
                    <SectionHeading icon={Smartphone} title="Teléfono del menor" subtitle="Para comunicarnos con él durante el viaje, si tiene teléfono." badge="Opcional" />
                </div>
                <FormField label="Número de teléfono" id="celular" optional error={clientErrors.celular || errors.celular}>
                    <div className="relative">
                        <Smartphone aria-hidden="true" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input aria-invalid={Boolean(clientErrors.celular || errors.celular)} aria-describedby={clientErrors.celular || errors.celular ? 'celular-error' : undefined} id="celular" type="tel" inputMode="numeric" autoComplete="tel" maxLength={15} placeholder="Ej.: 912 345 678" className={`${inputClass} pl-11`} value={data.celular} onChange={(e) => setData('celular', e.target.value)} />
                    </div>
                </FormField>
            </section>

            <section aria-label="Familiar de aviso y notificaciones" className="vrx-contactos [&>div]:min-w-0">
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
            </section>

<<<<<<< HEAD
            {/* Información extra: secundaria y opcional. */}
            <section aria-labelledby="notas-extra" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/30 sm:p-6">
                <div id="notas-extra">
                    <SectionHeading icon={FileText} title="Información adicional" subtitle="Solo si necesitamos saber algo más." badge="Opcional" />
                </div>
                <FormField id="informacion_adicional" label="Indicación para una emergencia" optional error={clientErrors.informacion_adicional || errors.informacion_adicional}>
                    <textarea
                        aria-invalid={Boolean(clientErrors.informacion_adicional || errors.informacion_adicional)}
                        aria-describedby={clientErrors.informacion_adicional || errors.informacion_adicional ? "informacion_adicional-error" : undefined}
=======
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
>>>>>>> origin/test
                        id="informacion_adicional"
                        rows={3}
                        maxLength={1000}
                        className={`${inputClass} h-auto min-h-[108px] resize-y py-3`}
                        value={data.informacion_adicional}
                        onChange={(e) => setData('informacion_adicional', e.target.value)}
                        placeholder="Ej.: Llamar primero a Rosa, su abuela."
                    />
                </FormField>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <p className="inline-flex items-start gap-1.5 leading-5">
                        <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                        Las alergias y medicinas van en la ficha médica.
                    </p>
                    <span className="tabular-nums">{(data.informacion_adicional || '').length}/1000</span>
                </div>
            </section>

            {/* En móviles, el botón se mantiene visible al llegar al final. */}
            <div className="vrx-save-bar sticky bottom-0 z-10 -mx-2 border-t border-slate-200 bg-white/95 px-3 py-3 shadow-[0_-8px_28px_rgba(15,23,42,0.05)] backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:px-5 sm:py-4 sm:shadow-sm">
                {incompleteHint && (
                    <p role="status" className="mb-3 flex items-center gap-2 text-xs font-medium text-amber-700">
                        <AlertCircle size={16} aria-hidden="true" />{incompleteHint}
                    </p>
                )}
                <div className="flex flex-col items-center justify-center gap-3">
                    <p className="hidden text-xs leading-5 text-slate-500 sm:block" role="status">
                        {isDirty
                            ? 'Tienes cambios sin guardar.'
                            : recentlySuccessful
                              ? 'Los cambios se guardaron correctamente.'
                              : 'Puede guardar y volver a completar la información después.'}
                    </p>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-[240px]"
                    >
                        {processing ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
                        {processing ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                </div>
            </div>
                </div>
            </div>
        </form>
    );
}
