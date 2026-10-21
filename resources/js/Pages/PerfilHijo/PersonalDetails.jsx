import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { LockKeyhole, ShieldCheck, Save, CircleHelp, MessageCircle } from 'lucide-react';
import './formDatosPersonales.css';
import { PhoneWithCountryInput } from '@/Pages/PerfilHijo/formUi';
import { resolvePhoneAutofill, splitStoredPhone } from '@/utils/phoneCountry';

export default function PersonalDetails({ hijo }) {
    const { whatsapp_contact_phone } = usePage().props;
    const agencyPhone = String(whatsapp_contact_phone || '').replace(/\D/g, '');
    const agencyWhatsApp = agencyPhone ? `https://wa.me/${agencyPhone}?text=${encodeURIComponent('Hola, necesito corregir los datos del estudiante en la intranet de Viajes Roxana.')}` : null;
    const savedPhone = String(hijo.celular || '').trim();
    const initialPhone = savedPhone.startsWith('+')
        ? resolvePhoneAutofill(savedPhone, '51')
        : splitStoredPhone(savedPhone);
    const { data, setData, post, processing, errors, recentlySuccessful, isDirty, defaults, transform } = useForm({
        genero: hijo.genero || '',
        pais_origen: hijo.pais_origen || '',
        celular: initialPhone.phone,
        celular_country_code: initialPhone.countryCode,
    });
    const [phoneHelpOpen, setPhoneHelpOpen] = useState(false);
    const birth = hijo.fecha_nacimiento?.slice(0, 10);
    const birthLabel = birth ? birth.split('-').reverse().join('/') : 'No registrada';
    const fieldClass = 'mt-2 block w-full rounded-xl px-4 py-3';
    const submit = (event) => {
        event.preventDefault();
        transform(({ celular_country_code, celular, ...fields }) => ({
            ...fields,
            seccion: 'datos_personales',
            celular: celular ? `+${celular_country_code}${celular}` : '',
        }));
        post(route('perfil.hijo.update', hijo.id), {
            preserveScroll: true,
            onSuccess: () => defaults(),
            onError: (fields) => requestAnimationFrame(() => document.getElementById(Object.keys(fields)[0] === 'celular_country_code' ? 'celular-country' : Object.keys(fields)[0])?.focus()),
        });
    };
    return <form onSubmit={submit} className="vrx-perfil vrx-personal space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="identity-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="identity-title" className="font-bold">Identidad del estudiante</h2>
                <span className="inline-flex items-center gap-1 text-sm text-slate-600"><LockKeyhole size={14} aria-hidden="true" /> Solo lectura</span>
            </div>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-sm text-slate-600">Nombre completo</dt><dd className="mt-1 break-words text-lg font-semibold text-slate-900">{hijo.nombres || 'No registrado'}</dd></div>
                <div><dt className="text-sm text-slate-600">Documento de identidad</dt><dd className="mt-1 break-words font-semibold text-slate-900">{hijo.doc_numero || 'No registrado'}</dd></div>
                <div><dt className="text-sm text-slate-600">Fecha de nacimiento</dt><dd className="mt-1 font-semibold text-slate-900">{birthLabel}</dd></div>
            </dl>
            <p className="mt-5 flex items-start gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600"><MessageCircle size={17} className="mt-0.5 shrink-0 text-green-600" aria-hidden="true" /><span>¿Detectó un error? {agencyWhatsApp ? <a href={agencyWhatsApp} target="_blank" rel="noopener noreferrer" className="vrx-agency-whatsapp" aria-label="Escribir a la agencia por WhatsApp (abre en otra pestaña)">Escríbanos por WhatsApp para corregirlo.</a> : 'Comuníquese con la agencia para corregirlo.'}</span></p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="optional-title">
            <h2 id="optional-title" className="font-bold">Datos del estudiante</h2>
            <p id="optional-help" className="mt-2 text-slate-600">Complete estos datos para habilitar la exportación del PDF.</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div><label htmlFor="genero" className="font-semibold">Género <span className="text-sm font-normal text-red-700">(obligatorio)</span></label>
                    <select id="genero" required className={fieldClass} value={data.genero} onChange={e => setData('genero', e.target.value)} aria-invalid={!!errors.genero} aria-describedby={errors.genero ? 'genero-error' : 'optional-help'}>
                        <option value="">Seleccione una opción</option><option value="femenino">Femenino</option><option value="masculino">Masculino</option><option value="otro">Otro</option>
                    </select>{errors.genero && <p id="genero-error" role="alert" className="mt-2 text-red-700">{errors.genero}</p>}
                </div>
                <div><label htmlFor="pais_origen" className="font-semibold">País de origen <span className="text-sm font-normal text-red-700">(obligatorio)</span></label>
                    <input id="pais_origen" required autoComplete="country-name" maxLength={100} className={fieldClass} value={data.pais_origen} placeholder="Ej.: Perú" onChange={e => setData('pais_origen', e.target.value)} aria-invalid={!!errors.pais_origen} aria-describedby={errors.pais_origen ? 'pais_origen-error' : undefined} />
                    {errors.pais_origen && <p id="pais_origen-error" role="alert" className="mt-2 text-red-700">{errors.pais_origen}</p>}
                </div>
                <div className="sm:col-span-2">
                    <div className="relative flex flex-wrap items-center gap-x-2">
                        <label htmlFor="celular" className="font-semibold">Teléfono del estudiante <span className="text-sm font-normal text-red-700">(obligatorio)</span></label>
                        <span className="inline-flex">
                            <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-red-700 hover:bg-red-50" aria-label="¿Por qué necesitamos el teléfono del estudiante?" aria-describedby="celular-purpose" aria-expanded={phoneHelpOpen} onBlur={() => setPhoneHelpOpen(false)} onClick={() => setPhoneHelpOpen(open => !open)} onKeyDown={event => { if (event.key === 'Escape') setPhoneHelpOpen(false); }}>
                                <CircleHelp size={20} aria-hidden="true" />
                            </button>
                            <span id="celular-purpose" role="tooltip" hidden={!phoneHelpOpen} className="absolute left-0 top-full z-20 w-full max-w-sm rounded-xl border border-red-200 bg-white p-3 text-sm leading-relaxed text-slate-700 shadow-lg">Solo para informar a su hijo sobre el itinerario y los avisos del viaje.</span>
                        </span>
                    </div>
                    <div className="mt-2"><PhoneWithCountryInput
                        id="celular"
                        required
                        countryCode={data.celular_country_code}
                        phone={data.celular}
                        countryLabel="País del teléfono del estudiante"
                        aria-invalid={!!errors.celular}
                        aria-describedby={errors.celular ? 'celular-help celular-error' : 'celular-help'}
                        onChange={({ telefono_country_code, telefono }) => setData(values => ({ ...values, celular_country_code: telefono_country_code, celular: telefono }))}
                    /></div>
                    <p id="celular-help" className="mt-2 text-sm text-slate-600">Elija el país y escriba el número sin el prefijo.</p>
                    {errors.celular && <p id="celular-error" role="alert" className="mt-2 text-red-700">{errors.celular}</p>}
                </div>
            </div>
        </section>
        <p className="flex items-center justify-center gap-2 px-2 text-sm text-slate-600"><ShieldCheck size={18} className="shrink-0 text-red-700" aria-hidden="true" /> Acceso protegido por su cuenta.</p>
        <div className="vrx-save-bar sticky bottom-0 bg-[#fff1f2] py-4 sm:static">
            <p role="status" aria-live="polite" className={isDirty || recentlySuccessful ? "mb-3 text-center text-sm text-slate-700" : "sr-only"}>{isDirty ? 'Cambios sin guardar' : recentlySuccessful ? 'Datos guardados' : ''}</p>
            <button disabled={processing} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-base font-semibold text-white disabled:opacity-60" type="submit"><Save size={20} aria-hidden="true" />{processing ? 'Guardando…' : 'Guardar datos'}</button>
        </div>
    </form>;
}
