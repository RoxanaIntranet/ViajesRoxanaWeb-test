import { useEffect, useMemo, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    ChevronDown,
    ClipboardList,
    FileText,
    Info,
    LoaderCircle,
    Save,
    Smartphone,
    UserRound,
} from 'lucide-react';
import ContactosEmergencia from '@/Pages/PerfilHijo/ContactosEmergencia';
import { SecurityFaq } from '@/Pages/PerfilHijo/FichaFormUi';
import { formatDateSafe } from '@/utils/dateUtils';
import './formDatosPersonales.css';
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
const CELULAR_PATTERN = /^[\d\s+\-()]+$/;

function isEmptyContacto(contacto) {
    const nombre = String(contacto?.nombre || '').trim();
    const parentesco = String(contacto?.parentesco || '').trim();
    const telefono = String(contacto?.telefono || '').trim();
    return nombre === '' && parentesco === '' && telefono === '';
}
function firstErrorFieldId(fieldErrors) {
    if (fieldErrors.genero) return 'genero';
    if (fieldErrors.pais_origen) return 'pais_origen';
    if (fieldErrors.celular) return 'celular';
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
    const { data, setData, post, processing, errors, transform, isDirty, recentlySuccessful, defaults } = useForm({
        genero: hijo?.genero || '',
        pais_origen: hijo?.pais_origen || 'Perú',
        celular: hijo?.celular || '',
        informacion_adicional: hijo?.informacion_adicional || '',
        contactos_emergencia: normalizeContactosEmergencia(hijo),
    });
    const [clientErrors, setClientErrors] = useState({});
    const [incompleteHint, setIncompleteHint] = useState(null);

    // El estado del contacto es independiente del progreso general.
    const contactoCompleto = hasCompleteEmergencyContact(data.contactos_emergencia);

    const { percentage, missingHint } = useMemo(() => {
        const contacto = data.contactos_emergencia?.[0] || {};
        const celular = String(data.celular || '').trim();
        const telefono = String(contacto.telefono || '').trim();

        const campos = [
            {
                label: 'género',
                completo: String(data.genero || '').trim() !== '',
            },
            {
                label: 'país de origen',
                completo: String(data.pais_origen || '').trim() !== '',
            },
            {
                label: 'celular del estudiante',
                completo: celular !== '' &&
                    CELULAR_PATTERN.test(celular) && /\d/.test(celular),
            },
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
        data.genero,
        data.pais_origen,
        data.celular,
        data.contactos_emergencia,
        hijo?.padre?.phone,
    ]);
    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    // Conservamos exactamente los nombres y la estructura enviados al servidor.
    transform((formData) => ({
        genero: formData.genero,
        pais_origen: formData.pais_origen,
        celular: formData.celular,
        informacion_adicional: formData.informacion_adicional,
        contactos_emergencia: hasCompleteEmergencyContact(formData.contactos_emergencia)
            ? formData.contactos_emergencia.slice(0, 1)
            : [],
    }));

    const handleSubmit = (e) => {
        e.preventDefault();
        if (processing) return;
        setIncompleteHint(null);

        const contactos = Array.isArray(data.contactos_emergencia) ? data.contactos_emergencia : [];
        const contacto = contactos[0] || {};
        const nombre = String(contacto.nombre || '').trim();
        const parentesco = String(contacto.parentesco || '').trim();
        const telefono = String(contacto.telefono || '').trim();
        const celular = String(data.celular || '').trim();
        const fieldErrors = {};

        if (celular !== '' && (!CELULAR_PATTERN.test(celular) || !/\d/.test(celular))) {
            fieldErrors.celular = 'Ingrese un teléfono válido. Puede incluir +, espacios, guiones o paréntesis.';
        }

        if (!isEmptyContacto(contacto)) {
            if (nombre === '') fieldErrors.nombre = 'Escriba el nombre y el apellido.';
            if (parentesco === '') fieldErrors.parentesco = 'Elija quién es para el estudiante.';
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
                // Si el perfil está completo, el servidor conserva su redirección original.
                if (!savingIncomplete) {
                    defaults();
                    return;
                }

                setIncompleteHint('Añade un familiar de aviso para completar el perfil.');
                if (response?.props?.flash?.hijo) {
                    const hijoActualizado = response.props.flash.hijo;
                    const savedData = {
                        ...data,
                        genero: hijoActualizado.genero ?? data.genero,
                        pais_origen: hijoActualizado.pais_origen || data.pais_origen,
                        celular: hijoActualizado.celular ?? data.celular,
                        informacion_adicional: hijoActualizado.informacion_adicional ?? data.informacion_adicional,
                        contactos_emergencia: normalizeContactosEmergencia(hijoActualizado),
                    };
                    setData(savedData);
                    defaults(savedData);
                } else {
                    defaults();
                }
            },
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['celular'])) {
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

    const documento = hijo?.doc_numero ? [hijo?.doc_tipo || 'DNI', hijo.doc_numero].join(' ') : '';
    const fechaNacimiento = hijo?.fecha_nacimiento
        ? formatDateSafe(hijo.fecha_nacimiento, 'es-PE')
        : '';

    return (
        <form onSubmit={handleSubmit} className="vrx-perfil mx-auto w-full max-w-[1280px] pb-5">
            {/* En móvil: estudiante, formulario y, al final, ayuda. */}
            <div className="vrx-layout">
                    <section className="vrx-student-card" aria-labelledby="resumen-estudiante">
                        <div className="vrx-student-top">
                            <span className="vrx-avatar" aria-hidden="true">
                                {getInitials(hijo?.nombres) || <UserRound size={26} />}
                            </span>
                            <div>
                                <p className="vrx-eyebrow">ESTUDIANTE</p>
                                <h2 id="resumen-estudiante">{hijo?.nombres || 'Estudiante'}</h2>
                            </div>
                        </div>

                        <dl className="vrx-identity">
                            <div>
                                <dt>Documento</dt>
                                <dd>{documento || 'Por confirmar'}</dd>
                            </div>
                            <div>
                                <dt>Fecha de nacimiento</dt>
                                <dd>{fechaNacimiento || 'Por confirmar'}</dd>
                            </div>
                        </dl>

                        <div className={`vrx-contact-status ${contactoCompleto && !isDirty ? 'is-complete' : ''}`}>
                            {isDirty
                                ? <AlertCircle size={23} aria-hidden="true" />
                                : contactoCompleto
                                  ? <CheckCircle2 size={23} aria-hidden="true" />
                                  : <Info size={23} aria-hidden="true" />}
                            <div>
                                <strong>
                                    {isDirty
                                        ? 'Tienes cambios sin guardar'
                                        : contactoCompleto
                                          ? 'Información de contacto completa'
                                          : 'Añade un familiar de aviso'}
                                </strong>
                                <p>
                                    {isDirty
                                        ? 'Pulse “Guardar cambios” para registrar la información.'
                                        : recentlySuccessful
                                          ? 'Los cambios se guardaron correctamente.'
                                          : contactoCompleto
                                            ? 'La información de contacto guardada está completa.'
                                            : 'Indique a quién podemos llamar si no logramos comunicarnos con usted.'}
                                </p>
                            </div>
                        </div>
                    </section>

                <div className="vrx-main min-w-0 space-y-4 sm:space-y-5">
            {/* Datos básicos. Dos columnas en escritorio, una en teléfono. */}
            <section aria-labelledby="datos-basicos" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/30 sm:p-6">
                <div id="datos-basicos">
                    <SectionHeading icon={ClipboardList} title="Información del estudiante" subtitle="Complete solo los datos que falten." />
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
                    <FormField label="Género" id="genero" optional error={clientErrors.genero || errors.genero}>
                        <div className="relative">
                            <select aria-invalid={Boolean(clientErrors.genero || errors.genero)} aria-describedby={clientErrors.genero || errors.genero ? "genero-error" : undefined} id="genero" className={`${inputClass} appearance-none pr-10`} value={data.genero} onChange={(e) => setData('genero', e.target.value)}>
                                <option value="">Seleccionar</option>
                                {GENEROS.map((genero) => <option key={genero.value} value={genero.value}>{genero.label}</option>)}
                            </select>
                            <ChevronDown aria-hidden="true" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        </div>
                    </FormField>
                    <FormField label="País de origen" id="pais_origen" error={errors.pais_origen}>
                        <div className="relative">
                            <select aria-invalid={Boolean(errors.pais_origen)} aria-describedby={errors.pais_origen ? "pais_origen-error" : undefined} id="pais_origen" className={`${inputClass} appearance-none pr-10`} value={data.pais_origen} onChange={(e) => setData('pais_origen', e.target.value)}>
                                {PAISES_ORIGEN.map((pais) => <option key={pais} value={pais}>{pais}</option>)}
                            </select>
                            <ChevronDown aria-hidden="true" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        </div>
                    </FormField>
                    <div className="sm:col-span-2">
                        <FormField label="Celular del estudiante" id="celular" optional hint="Si tiene celular, también podrá recibir avisos del viaje." error={clientErrors.celular || errors.celular}>
                            <div className="relative">
                                <Smartphone aria-hidden="true" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input aria-invalid={Boolean(clientErrors.celular || errors.celular)} aria-describedby={clientErrors.celular || errors.celular ? "celular-error" : "celular-hint"} id="celular" type="tel" inputMode="numeric" autoComplete="tel" maxLength={15} placeholder="Ej.: 912 345 678" className={`${inputClass} pl-11`} value={data.celular} onChange={(e) => setData('celular', e.target.value)} />
                            </div>
                        </FormField>
                    </div>
                </div>
            </section>

            {/* El componente original se mantiene para conservar todos sus campos y banderas de WhatsApp. */}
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

            {/* Información extra: secundaria y opcional. */}
            <section aria-labelledby="notas-extra" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/30 sm:p-6">
                <div id="notas-extra">
                    <SectionHeading icon={FileText} title="Información adicional" subtitle="Solo si necesitamos saber algo más." badge="Opcional" />
                </div>
                <FormField id="informacion_adicional" label="Indicación para una emergencia" optional error={clientErrors.informacion_adicional || errors.informacion_adicional}>
                    <textarea
                        aria-invalid={Boolean(clientErrors.informacion_adicional || errors.informacion_adicional)}
                        aria-describedby={clientErrors.informacion_adicional || errors.informacion_adicional ? "informacion_adicional-error" : undefined}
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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-[190px]"
                    >
                        {processing ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
                        {processing ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                </div>
            </div>
                </div>
                <SecurityFaq className="vrx-help-card vf-help" />
            </div>
        </form>
    );
}
