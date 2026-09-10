import { Bell, Users } from 'lucide-react';
import {
    Field,
    FormCheckbox,
    FormInput,
    FormSelect,
    PhoneWithCountryInput,
    SectionCard,
} from '@/Pages/PerfilHijo/formUi';
import {
    emptyContactoEmergencia,
    formatPhoneDisplay,
    getFirstName,
    PARENTESCOS_CONTACTO,
} from '@/Pages/PerfilHijo/utils';

export default function ContactosEmergencia({
    contactos,
    padre,
    estudianteNombre,
    errors = {},
    clientErrors = {},
    onChange,
}) {
    const contacto = contactos[0] || emptyContactoEmergencia(false, { recibe_notificaciones: true });
    const hasContacto = contactos.length > 0;
    const notificationsOn = contacto.recibe_notificaciones !== false;
    const tieneDatos = String(contacto.nombre || '').trim() !== ''
        || String(contacto.parentesco || '').trim() !== ''
        || String(contacto.telefono || '').trim() !== '';

    const updateContacto = (patch) => {
        onChange([{ ...contacto, ...patch }]);
    };

    const clearContacto = () => {
        onChange([emptyContactoEmergencia(false, { recibe_notificaciones: true })]);
    };

    const primerNombre = getFirstName(estudianteNombre) || 'el estudiante';
    const fieldError = (field) => clientErrors[field] || errors[`contactos_emergencia.0.${field}`];
    const telefonoPadre = formatPhoneDisplay(padre?.phone);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-4 shadow-sm ring-1 ring-emerald-100">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <Bell className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                    <p className="text-base font-bold text-emerald-900">Este número ya recibe las notificaciones por WhatsApp</p>
                    <p className="mt-0.5 text-sm text-emerald-800/80">
                        {[padre?.name || 'Tu cuenta', padre?.parentesco, telefonoPadre].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 text-sm text-emerald-800/80">
                        Los avisos llegan solo cuando el viaje ya ha empezado.
                    </p>
                </div>
            </div>

            {hasContacto && (
                <SectionCard
                    icon={Users}
                    title="Un familiar de aviso"
                    description={`Si hay una emergencia y tú no contestas, llamaremos a esta persona por ${primerNombre}.`}
                >
                    <Field
                        label="Nombre y apellido"
                        htmlFor="contacto-nombre-0"
                        error={fieldError('nombre')}
                    >
                        <FormInput
                            id="contacto-nombre-0"
                            value={contacto.nombre}
                            onChange={(e) => updateContacto({ nombre: e.target.value })}
                            placeholder="Rosa Pérez"
                            autoComplete="name"
                        />
                    </Field>

                    <Field
                        label="Parentesco"
                        htmlFor="contacto-parentesco-0"
                        error={fieldError('parentesco')}
                    >
                        <FormSelect
                            id="contacto-parentesco-0"
                            value={contacto.parentesco}
                            onChange={(e) => updateContacto({ parentesco: e.target.value })}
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
                        label="Teléfono de WhatsApp"
                        htmlFor="contacto-telefono-0"
                        hint="Sin el 0. Ejemplo: 987654321"
                        error={fieldError('telefono') || fieldError('telefono_country_code')}
                    >
                        <PhoneWithCountryInput
                            id="contacto-telefono-0"
                            countryCode={contacto.telefono_country_code || '51'}
                            phone={contacto.telefono}
                            onChange={updateContacto}
                        />
                    </Field>

                    <FormCheckbox
                        id="contacto-whatsapp-0"
                        name="recibe_notificaciones"
                        checked={notificationsOn}
                        onChange={() => updateContacto({ recibe_notificaciones: !notificationsOn })}
                    >
                        Avisarle por WhatsApp solo cuando el viaje ya haya empezado.
                    </FormCheckbox>

                    {tieneDatos && (
                        <button
                            type="button"
                            onClick={clearContacto}
                            className="text-base font-semibold text-brand hover:underline"
                        >
                            Quitar este familiar
                        </button>
                    )}
                </SectionCard>
            )}
        </div>
    );
}
