import { useState } from 'react';
import { Pencil, ShieldAlert, UserPlus, UserRound } from 'lucide-react';
import { Field, FormInput, FormSelect, SwitchToggle } from '@/Pages/PerfilHijo/formUi';
import {
    countNotificacionesActivas,
    emptyContactoEmergencia,
    getInitials,
    MAX_CONTACTOS_EMERGENCIA,
    notifyWarning,
    PARENTESCOS_CONTACTO,
} from '@/Pages/PerfilHijo/utils';

export default function ContactosEmergencia({ contactos, padre, errors, onChange }) {
    const [editingIndex, setEditingIndex] = useState(() =>
        contactos.length === 0 ? null : contactos.findIndex((contacto) => !contacto.nombre || !contacto.telefono)
    );

    const activos = countNotificacionesActivas(contactos);
    const puedeAgregar = contactos.length < MAX_CONTACTOS_EMERGENCIA;
    const restantes = MAX_CONTACTOS_EMERGENCIA - contactos.length;

    const updateContacto = (index, patch) => {
        onChange(contactos.map((contacto, i) => (i === index ? { ...contacto, ...patch } : contacto)));
    };

    const addContacto = () => {
        if (!puedeAgregar) {
            notifyWarning(
                'Límite de contactos alcanzado',
                'Ya tienes registrados los 2 familiares extra permitidos.'
            );
            return;
        }

        const esPrincipal = contactos.length === 0;
        onChange([...contactos, emptyContactoEmergencia(esPrincipal, { recibe_notificaciones: true })]);
        setEditingIndex(contactos.length);
    };

    const removeContacto = (index) => {
        const next = contactos
            .filter((_, i) => i !== index)
            .map((contacto, i) => ({ ...contacto, es_principal: i === 0 }));

        onChange(next);
        setEditingIndex(null);
    };

    return (
        <section>
            <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Contactos de Emergencia</h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Agrega hasta 2 familiares extra. No uses tu propio número: tú ya recibes los avisos con tu cuenta.
                    </p>
                </div>
                {contactos.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-brand">
                        {activos} de {contactos.length} recibe{activos === 1 ? '' : 'n'} notificaciones
                    </span>
                )}
            </div>

            {/* datos del padre emergencia */}
            {/* <article className="mt-5 rounded-2xl border border-gray-100 bg-gray-50 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-brand">
                        <UserRound className="h-5 w-5" strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-bold text-gray-900">
                                {padre?.name || 'Tu cuenta'}
                            </h4>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                                Padre / apoderado
                            </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                            {[padre?.parentesco, padre?.phone].filter(Boolean).join(' · ') || 'Tu teléfono de cuenta'}
                        </p>
                        <p className="mt-2 text-xs text-gray-500">
                            Recibe siempre los avisos del viaje. Este bloque no ocupa uno de los 2 contactos extra.
                        </p>
                    </div>
                </div>
            </article> */}

            <div className="mt-4 space-y-4">
                {contactos.map((contacto, index) => (
                    <ContactoCard
                        key={contacto.id ?? `nuevo-${index}`}
                        contacto={contacto}
                        index={index}
                        isEditing={editingIndex === index}
                        errors={errors}
                        onEdit={() => setEditingIndex(index)}
                        onCancelEdit={() => setEditingIndex(null)}
                        onChange={(patch) => updateContacto(index, patch)}
                        onRemove={() => removeContacto(index)}
                    />
                ))}

                {puedeAgregar && (
                    <button
                        type="button"
                        onClick={addContacto}
                        className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-red-200 bg-white px-4 py-8 text-center transition-colors hover:border-brand hover:bg-red-50/40"
                    >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-brand">
                            <UserPlus className="h-6 w-6" strokeWidth={2} />
                        </span>
                        <span className="text-sm font-semibold text-gray-800">
                            {contactos.length === 0 ? 'Agregar familiar extra' : 'Agregar otro familiar'}
                        </span>
                        <span className="text-xs text-gray-500">
                            {contactos.length === 0
                                ? 'Puedes agregar hasta 2 contactos además de tu cuenta'
                                : `Puedes agregar ${restantes} contacto más`}
                        </span>
                    </button>
                )}
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-gray-50 px-4 py-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-brand" strokeWidth={2} />
                <div>
                    <p className="text-sm font-semibold text-gray-800">Notificaciones importantes del viaje</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                        Tú recibes los avisos como padre o apoderado. Los familiares extra solo los reciben si tienen
                        las notificaciones activadas.
                    </p>
                </div>
            </div>
        </section>
    );
}

function ContactoCard({ contacto, index, isEditing, errors, onEdit, onCancelEdit, onChange, onRemove }) {
    const esPrincipal = Boolean(contacto.es_principal) || index === 0;
    const primerNombre = (contacto.nombre || '').trim().split(/\s+/)[0] || 'Este familiar';
    const notificationsOn = contacto.recibe_notificaciones !== false;
    const fieldError = (field) => errors[`contactos_emergencia.${index}.${field}`];

    return (
        <article className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm font-bold text-brand">
                    {getInitials(contacto.nombre || 'Contacto')}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-gray-900">
                            {contacto.nombre || (esPrincipal ? 'Familiar extra' : 'Otro familiar')}
                        </h4>
                        {esPrincipal && (
                            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                                Contacto extra 1
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                        {[contacto.parentesco, contacto.telefono].filter(Boolean).join(' · ') || 'Completa los datos del familiar'}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={isEditing ? onCancelEdit : onEdit}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-800"
                >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                    {isEditing ? 'Cerrar' : 'Editar'}
                </button>
            </div>

            {isEditing && (
                <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-3">
                    <Field label="Nombre completo" htmlFor={`contacto-nombre-${index}`} error={fieldError('nombre')}>
                        <FormInput
                            id={`contacto-nombre-${index}`}
                            value={contacto.nombre}
                            onChange={(e) => onChange({ nombre: e.target.value })}
                            placeholder="Nombre y apellido"
                        />
                    </Field>
                    <Field label="Parentesco" htmlFor={`contacto-parentesco-${index}`} error={fieldError('parentesco')}>
                        <FormSelect
                            id={`contacto-parentesco-${index}`}
                            value={contacto.parentesco}
                            onChange={(e) => onChange({ parentesco: e.target.value })}
                        >
                            <option value="">Seleccionar</option>
                            {PARENTESCOS_CONTACTO.map((parentesco) => (
                                <option key={parentesco} value={parentesco}>
                                    {parentesco}
                                </option>
                            ))}
                        </FormSelect>
                    </Field>
                    <Field label="Teléfono" htmlFor={`contacto-telefono-${index}`} error={fieldError('telefono')}>
                        <FormInput
                            id={`contacto-telefono-${index}`}
                            type="tel"
                            value={contacto.telefono}
                            onChange={(e) => onChange({ telefono: e.target.value })}
                            placeholder="987 654 321"
                        />
                    </Field>
                    <div className="sm:col-span-3">
                        <button
                            type="button"
                            onClick={onRemove}
                            className="text-sm font-semibold text-brand hover:underline"
                        >
                            Quitar este familiar
                        </button>
                    </div>
                </div>
            )}

            <div
                className={`mt-4 flex flex-col gap-3 rounded-xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                    notificationsOn ? 'bg-emerald-50' : 'bg-gray-50'
                }`}
            >
                <div>
                    <p className={`text-sm font-semibold ${notificationsOn ? 'text-emerald-800' : 'text-gray-700'}`}>
                        {notificationsOn ? 'Notificaciones activadas' : 'Notificaciones desactivadas'}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                        {notificationsOn
                            ? `${primerNombre} recibirá los avisos importantes del viaje.`
                            : `${primerNombre} no recibirá avisos del viaje.`}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className={`text-xs font-semibold ${notificationsOn ? 'text-emerald-700' : 'text-gray-500'}`}>
                        {notificationsOn ? 'Activo' : 'Inactivo'}
                    </span>
                    <SwitchToggle
                        checked={notificationsOn}
                        label={`Notificaciones para ${primerNombre}`}
                        onChange={() => onChange({ recibe_notificaciones: !notificationsOn })}
                    />
                </div>
            </div>
        </article>
    );
}
