import { useState } from 'react';
import { Bell, Plus, Trash2, LockKeyhole, Phone, CircleHelp } from 'lucide-react';
import { Field, FormInput, FormSelect, PhoneWithCountryInput } from '@/Pages/PerfilHijo/formUi';
import {
    emptyContactoEmergencia,
    formatPhoneDisplay,
    MAX_CONTACTOS_EMERGENCIA,
    PARENTESCOS_CONTACTO,
} from '@/Pages/PerfilHijo/utils';

export default function ContactosEmergencia({ contactos = [], padre, estudianteNombre, errors = {}, clientErrors = {}, onChange }) {
    const [contactHelpIndex, setContactHelpIndex] = useState(null);
    const items = contactos.length ? contactos : [emptyContactoEmergencia(false, { recibe_notificaciones: true })];
    const phoneParent = formatPhoneDisplay(padre?.phone);
    const errorFor = (index, field) => clientErrors[`contactos_emergencia.${index}.${field}`]
        || (index === 0 ? clientErrors[field] : null)
        || errors[`contactos_emergencia.${index}.${field}`];

    const normalizeNotificationOrder = (contacts) => contacts.map((item, current) => ({
        ...item,
        recibe_notificaciones: current === 0,
        es_principal: current === 0,
    }));
    const update = (index, patch) => onChange(normalizeNotificationOrder(items.map((item, current) => current === index
        ? { ...item, ...patch }
        : item)));
    const contactReady = (contacto) => Boolean(String(contacto.nombre || '').trim())
        && PARENTESCOS_CONTACTO.includes(contacto.parentesco)
        && /^\d{6,15}$/.test(String(contacto.telefono || '').trim());
    const incompleteIndex = items.findIndex((contacto) => !contactReady(contacto));
    const canAdd = incompleteIndex === -1 && items.length < MAX_CONTACTOS_EMERGENCIA;
    const add = () => {
        if (!canAdd) return;
        onChange(normalizeNotificationOrder([...items, emptyContactoEmergencia(false, { recibe_notificaciones: false })]));
    };
    const remove = (index) => {
        const remaining = items.filter((_, current) => current !== index);
        onChange(normalizeNotificationOrder(remaining.length ? remaining : [emptyContactoEmergencia(false, { recibe_notificaciones: true })]));
    };

    return (
        <div className="vrx-emergency space-y-4">
            <div className="space-y-5 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
                <section className="vrx-primary-contact" aria-labelledby="primary-contact-title">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id="primary-contact-title" className="font-bold text-gray-900">Contacto principal</h2>
                        <span className="inline-flex items-center gap-1 text-sm text-slate-600"><LockKeyhole size={14} aria-hidden="true" /> Solo lectura</span>
                    </div>
                    <dl className="mt-4 space-y-3">
                        <div><dt className="sr-only">Nombre del contacto principal</dt><dd className="break-words font-semibold text-slate-900">{padre?.name || 'Titular de la cuenta'}</dd></div>
                        <div><dt className="sr-only">Teléfono del contacto principal</dt><dd className="flex items-center gap-2 font-semibold text-slate-900"><Phone size={18} className="shrink-0 text-brand" aria-hidden="true" /><span className="break-all">{phoneParent || 'Sin teléfono registrado'}</span></dd></div>
                    </dl>
                    {phoneParent && <p className="vrx-whatsapp-note"><Bell size={16} aria-hidden="true" /> Recibe los avisos por WhatsApp.</p>}
                </section>
                {items.map((contacto, index) => (
                    <div key={contacto.id || `nuevo-${index}`} className="vrx-contact-card rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                        <div className="relative mb-4 grid grid-cols-[minmax(0,1fr)_44px] items-start gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-1"><h2 className="font-bold text-gray-900">Contacto adicional {index + 1}</h2>
                                <button type="button" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand hover:bg-red-50" aria-label="Límite de contactos adicionales" aria-describedby={`contact-limit-${index}`} aria-expanded={contactHelpIndex === index} onClick={() => setContactHelpIndex(current => current === index ? null : index)} onBlur={() => setContactHelpIndex(null)} onKeyDown={event => { if (event.key === 'Escape') setContactHelpIndex(null); }}><CircleHelp size={19} aria-hidden="true" /></button>
                                <span id={`contact-limit-${index}`} role="tooltip" hidden={contactHelpIndex !== index} className="absolute left-0 top-full z-20 w-full max-w-sm rounded-xl border border-red-200 bg-white p-3 text-sm text-slate-700 shadow-lg">Puede agregar hasta {MAX_CONTACTOS_EMERGENCIA} contactos. Complete estos datos antes de añadir otro.</span></div>
                            {(items.length > 1 || contacto.nombre || contacto.telefono) && <button type="button" onClick={() => remove(index)} aria-label={`Quitar contacto adicional ${index + 1}`} title="Quitar contacto" className="inline-flex h-11 w-11 items-center justify-center self-start justify-self-end rounded-xl text-brand hover:bg-red-50"><Trash2 size={20} aria-hidden="true" /></button>}
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Nombre y apellido" htmlFor={`contacto-nombre-${index}`} error={errorFor(index, 'nombre')}>
                                <FormInput id={`contacto-nombre-${index}`} value={contacto.nombre || ''} onChange={(event) => update(index, { nombre: event.target.value })} autoComplete="name" placeholder="Ej.: Rosa Pérez" />
                            </Field>
                            <Field label="¿Qué parentesco tiene?" htmlFor={`contacto-parentesco-${index}`} error={errorFor(index, 'parentesco')}>
                                <FormSelect id={`contacto-parentesco-${index}`} value={contacto.parentesco || ''} onChange={(event) => update(index, { parentesco: event.target.value })}>
                                    <option value="">Seleccionar</option>
                                    {PARENTESCOS_CONTACTO.map((value) => <option key={value} value={value}>{value}</option>)}
                                </FormSelect>
                            </Field>
                            <div className="sm:col-span-2">
                                <Field label="Teléfono del contacto" htmlFor={`contacto-telefono-${index}`} error={errorFor(index, 'telefono') || errorFor(index, 'telefono_country_code')}>
                                    <PhoneWithCountryInput id={`contacto-telefono-${index}`} countryCode={contacto.telefono_country_code || '51'} phone={contacto.telefono || ''} onChange={(patch) => update(index, patch)} />
                                </Field>
                            </div>
                        </div>
                        <p className="vrx-whatsapp-note"><Bell size={16} aria-hidden="true" /> {index === 0
                            ? 'Recibe los avisos por WhatsApp.'
                            : 'No recibe WhatsApp. Lo llamaremos si los contactos anteriores no responden.'}</p>
                    </div>
                ))}
                {items.length < MAX_CONTACTOS_EMERGENCIA && <button type="button" onClick={add} disabled={!canAdd} className="vrx-add-contact inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-brand px-4 py-3 font-semibold text-brand hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-500"><Plus size={18} aria-hidden="true" /> Agregar otro contacto</button>}


            </div>
        </div>
    );
}
