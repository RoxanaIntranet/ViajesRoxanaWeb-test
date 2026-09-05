import { useState } from 'react';
import { Bell, Pencil, ShieldAlert, User, UserPlus } from 'lucide-react';
import { Field, FormInput, FormSelect, PhoneWithCountryInput, SwitchToggle } from '@/Pages/PerfilHijo/formUi';
import {
    countNotificacionesActivas,
    emptyContactoEmergencia,
    formatPhoneDisplay,
    getInitials,
    MAX_CONTACTOS_EMERGENCIA,
    notifyWarning,
    PARENTESCOS_CONTACTO,
} from '@/Pages/PerfilHijo/utils';

export default function ContactosEmergencia({ contactos, padre, errors, onChange }) {
    const [editingIndex, setEditingIndex] = useState(() =>
        contactos.length === 0 ? null : contactos.findIndex((contacto) => !contacto.nombre || !contacto.telefono)
    );

    // El padre siempre cuenta: 1 principal fijo + extras.
    const total = 1 + contactos.length;
    const activos = 1 + countNotificacionesActivas(contactos);
    const puedeAgregar = contactos.length < MAX_CONTACTOS_EMERGENCIA;

    const updateContacto = (index, patch) => {
        onChange(contactos.map((contacto, i) => (i === index ? { ...contacto, ...patch } : contacto)));
    };

    const addContacto = () => {
        if (!puedeAgregar) {
            notifyWarning(
                'Límite de contactos alcanzado',
                'Ya tienes registrado el familiar extra permitido.'
            );
            return;
        }

        onChange([...contactos, emptyContactoEmergencia(false, { recibe_notificaciones: true })]);
        setEditingIndex(contactos.length);
    };

    const removeContacto = (index) => {
        const next = contactos
            .filter((_, i) => i !== index)
            .map((contacto, i) => ({ ...contacto, es_principal: i === 0 }));

        onChange(next);
        setEditingIndex(null);
    };

    const contactoPadre = {
        nombre: padre?.name || 'Tu cuenta',
        parentesco: padre?.parentesco || '',
        telefono: padre?.phone || '',
        recibe_notificaciones: true,
    };

    return (
        <section>
            <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">Contactos de Emergencia</h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Administra quién recibirá las notificaciones importantes del viaje.
                    </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-600">
                    <User className="h-3.5 w-3.5 text-gray-400" strokeWidth={2} />
                    <span className="font-bold text-brand">{activos}</span>
                    de
                    <span className="font-bold text-brand">{total}</span>
                    recibe{activos === 1 ? '' : 'n'} notificaciones
                </span>
            </div>

            <div className="mt-5 space-y-4">
                <ContactoCard
                    contacto={contactoPadre}
                    fijo
                    badge="Contacto principal"
                />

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
                        className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-4 py-10 text-center transition-colors hover:border-gray-400 hover:bg-gray-50"
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-brand">
                            <UserPlus className="h-5 w-5" strokeWidth={2} />
                        </span>
                        <span className="text-sm font-semibold text-gray-800">
                            Agregar contacto adicional
                        </span>
                        <span className="text-xs text-gray-400">
                            Puedes agregar 1 contacto más.
                        </span>
                    </button>
                )}
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-gray-50 px-4 py-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-brand" strokeWidth={2} />
                <div>
                    <p className="text-sm font-semibold text-gray-800">Notificaciones importantes del viaje</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                        Se enviarán por WhatsApp los avisos de trazabilidad (ubicación del viaje), cambios de itinerario y alertas al contacto que tenga las notificaciones activas.
                    </p>
                </div>
            </div>
        </section>
    );
}

function ContactoCard({
    contacto,
    index = 0,
    isEditing = false,
    errors = {},
    fijo = false,
    badge,
    onEdit,
    onCancelEdit,
    onChange,
    onRemove,
}) {
    const primerNombre = (contacto.nombre || '').trim().split(/\s+/)[0] || 'Este familiar';
    const notificationsOn = fijo || contacto.recibe_notificaciones !== false;
    const fieldError = (field) => errors[`contactos_emergencia.${index}.${field}`];
    const telefonoVisible = formatPhoneDisplay(contacto.telefono, contacto.telefono_country_code);
    const detalle = [contacto.parentesco, telefonoVisible].filter(Boolean).join(' • ');

    return (
        <article className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
            <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm font-bold text-brand">
                    {getInitials(contacto.nombre || 'Contacto')}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-gray-900">
                            {contacto.nombre || 'Completa este contacto'}
                        </h4>
                        {badge && (
                            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                                {badge}
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                        {detalle || 'Completa los datos del familiar'}
                    </p>
                </div>
                {!fijo && (
                    <button
                        type="button"
                        onClick={isEditing ? onCancelEdit : onEdit}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-800"
                    >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                        {isEditing ? 'Cerrar' : 'Editar'}
                    </button>
                )}
            </div>

            {isEditing && !fijo && (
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
                    <Field
                        label="Teléfono"
                        htmlFor={`contacto-telefono-${index}`}
                        error={fieldError('telefono') || fieldError('telefono_country_code')}
                    >
                        <PhoneWithCountryInput
                            id={`contacto-telefono-${index}`}
                            countryCode={contacto.telefono_country_code || '51'}
                            phone={contacto.telefono}
                            onChange={onChange}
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
                <div className="flex min-w-0 items-start gap-3">
                    <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            notificationsOn ? 'bg-emerald-600 text-white' : 'bg-gray-300 text-white'
                        }`}
                    >
                        <Bell className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <div>
                        <p className={`text-sm font-semibold ${notificationsOn ? 'text-emerald-800' : 'text-gray-700'}`}>
                            {notificationsOn ? 'Notificaciones activadas' : 'Notificaciones desactivadas'}
                        </p>
                        <p className={`mt-0.5 text-xs ${notificationsOn ? 'text-emerald-700/80' : 'text-gray-500'}`}>
                            {notificationsOn
                                ? `${primerNombre} recibirá por WhatsApp los avisos y la ubicación del viaje.`
                                : `${primerNombre} no recibirá avisos del viaje.`}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                    <SwitchToggle
                        checked={notificationsOn}
                        disabled={fijo}
                        label={`Notificaciones para ${primerNombre}`}
                        onChange={() => {
                            if (fijo) return;
                            onChange({ recibe_notificaciones: !notificationsOn });
                        }}
                    />
                    <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            notificationsOn
                                ? 'border-emerald-300 bg-white text-emerald-700'
                                : 'border-gray-200 bg-white text-gray-500'
                        }`}
                    >
                        {notificationsOn ? 'Activo' : 'Inactivo'}
                    </span>
                </div>
            </div>
        </article>
    );
}
