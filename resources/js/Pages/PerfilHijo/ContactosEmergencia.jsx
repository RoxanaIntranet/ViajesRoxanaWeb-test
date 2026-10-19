import { Bell, Plus, Trash2, Users } from 'lucide-react';
import { Field, FormInput, FormSelect, PhoneWithCountryInput, SectionCard } from '@/Pages/PerfilHijo/formUi';
import {
    emptyContactoEmergencia,
    formatPhoneDisplay,
    getFirstName,
    MAX_CONTACTOS_EMERGENCIA,
    PARENTESCOS_CONTACTO,
} from '@/Pages/PerfilHijo/utils';

export default function ContactosEmergencia({ contactos = [], padre, estudianteNombre, errors = {}, clientErrors = {}, onChange }) {
    const items = contactos.length ? contactos : [emptyContactoEmergencia(false, { recibe_notificaciones: true })];
    const firstName = getFirstName(estudianteNombre) || 'el estudiante';
    const phoneParent = formatPhoneDisplay(padre?.phone);
    const errorFor = (index, field) => clientErrors[`contactos_emergencia.${index}.${field}`]
        || (index === 0 ? clientErrors[field] : null)
        || errors[`contactos_emergencia.${index}.${field}`];

    const update = (index, patch) => onChange(items.map((item, current) => current === index
        ? { ...item, ...patch, recibe_notificaciones: true }
        : item));
    const add = () => onChange([...items, emptyContactoEmergencia(false, { recibe_notificaciones: true })]);
    const remove = (index) => {
        const remaining = items.filter((_, current) => current !== index);
        onChange(remaining.length ? remaining : [emptyContactoEmergencia(false, { recibe_notificaciones: true })]);
    };

    return (
        <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-gray-800">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <div>
                    <p className="font-semibold">Avisos por WhatsApp</p>
                    <p className="text-sm">{[padre?.name || 'Su cuenta', phoneParent].filter(Boolean).join(' · ')} ya recibe los avisos. Los contactos que agregue también recibirán las notificaciones del viaje por WhatsApp cuando correspondan.</p>
                </div>
            </div>

            <SectionCard icon={Users} title="Contactos de emergencia" description={`Si no podemos comunicarnos con usted, llamaremos a estas personas por ${firstName}.`}>
                {items.map((contacto, index) => (
                    <div key={contacto.id || `nuevo-${index}`} className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <h3 className="font-bold text-gray-900">Contacto {index + 1}</h3>
                            {(items.length > 1 || contacto.nombre || contacto.telefono) && <button type="button" onClick={() => remove(index)} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:underline"><Trash2 size={16} aria-hidden="true" /> Quitar</button>}
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Nombre y apellido" htmlFor={`contacto-nombre-${index}`} error={errorFor(index, 'nombre')}>
                                <FormInput id={`contacto-nombre-${index}`} value={contacto.nombre || ''} onChange={(event) => update(index, { nombre: event.target.value })} autoComplete="name" />
                            </Field>
                            <Field label="Parentesco" htmlFor={`contacto-parentesco-${index}`} error={errorFor(index, 'parentesco')}>
                                <FormSelect id={`contacto-parentesco-${index}`} value={contacto.parentesco || ''} onChange={(event) => update(index, { parentesco: event.target.value })}>
                                    <option value="">Seleccionar</option>
                                    {PARENTESCOS_CONTACTO.map((value) => <option key={value} value={value}>{value}</option>)}
                                </FormSelect>
                            </Field>
                            <div className="sm:col-span-2">
                                <Field label="Teléfono de WhatsApp" htmlFor={`contacto-telefono-${index}`} error={errorFor(index, 'telefono') || errorFor(index, 'telefono_country_code')}>
                                    <PhoneWithCountryInput id={`contacto-telefono-${index}`} countryCode={contacto.telefono_country_code || '51'} phone={contacto.telefono || ''} onChange={(patch) => update(index, patch)} />
                                </Field>
                            </div>
                        </div>
                        <p className="mt-3 text-sm text-gray-600">Recibirá avisos del viaje por WhatsApp.</p>
                    </div>
                ))}
                {items.length < MAX_CONTACTOS_EMERGENCIA && <button type="button" onClick={add} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50"><Plus size={18} aria-hidden="true" /> Agregar otro contacto</button>}
                <p className="text-sm text-gray-600">Puede agregar hasta {MAX_CONTACTOS_EMERGENCIA} contactos. Nombre y teléfono se guardan en campos separados.</p>
            </SectionCard>
        </div>
    );
}
