import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

const VACIO = {
    grupo_id: '',
    subgrupo_ids: [],
    titulo: '',
    detalle: '',
    si_no_autoriza: '',
    fecha_limite: '',
};

function Campo({ label, hint, error, children }) {
    return (
        <label className="block">
            <span className="text-sm font-semibold text-slate-800">{label}</span>
            {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
            {children}
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </label>
    );
}

const inputClass = 'mt-1.5 w-full rounded-xl border-slate-300';

export default function Form({ autorizacion = null, grupos = [], subgrupos = [] }) {
    const publicada = autorizacion?.estado === 'publicada';
    const form = useForm({ ...VACIO, ...(autorizacion || {}), subgrupo_ids: autorizacion?.subgrupo_ids || [] });
    const delGrupo = subgrupos.filter((item) => String(item.grupo_id) === String(form.data.grupo_id));

    const toggleSubgrupo = (id) => {
        const actual = form.data.subgrupo_ids.map(String);
        form.setData('subgrupo_ids', actual.includes(String(id))
            ? form.data.subgrupo_ids.filter((item) => String(item) !== String(id))
            : [...form.data.subgrupo_ids, id]);
    };

    const submit = (event) => {
        event.preventDefault();
        if (autorizacion) {
            form.put(route('autorizaciones.update', autorizacion.id));
            return;
        }
        form.post(route('autorizaciones.store'));
    };

    return (
        <AuthenticatedLayout header="Autorización">
            <Head title={autorizacion ? 'Editar autorización' : 'Nueva autorización'} />
            <main className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/40 to-amber-50/70 py-7">
                <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
                    <section className="rounded-3xl border border-white bg-white/90 p-5 shadow-sm sm:p-7">
                        <div className="mb-5 flex items-center justify-between gap-3">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900">{autorizacion ? 'Editar autorización' : 'Nueva autorización'}</h1>
                                <p className="mt-1 text-sm text-slate-500">Escribe como se lo dirías a un padre. Pocas palabras y una idea por línea.</p>
                            </div>
                            <Link href={autorizacion ? route('autorizaciones.show', autorizacion.id) : route('autorizaciones.index')} className="text-sm font-semibold text-[#9b2025]">Volver</Link>
                        </div>

                        {publicada && <p className="mb-5 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950">Ya está publicada. Si cambias el texto, los padres tienen que responder otra vez. El grupo ya no se cambia.</p>}

                        <div className="grid gap-5">
                            <Campo label="Grupo" error={form.errors.grupo_id}>
                                <select required disabled={publicada} value={form.data.grupo_id} onChange={(event) => { form.setData('grupo_id', event.target.value); form.setData('subgrupo_ids', []); }} className={inputClass}>
                                    <option value="">Selecciona un grupo</option>
                                    {grupos.map((grupo) => <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>)}
                                </select>
                            </Campo>

                            <fieldset disabled={publicada || !form.data.grupo_id}>
                                <legend className="text-sm font-semibold text-slate-800">Subgrupos <span className="font-normal text-slate-500">(vacío = todo el grupo)</span></legend>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                    {delGrupo.map((subgrupo) => (
                                        <label key={subgrupo.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                                            <input type="checkbox" checked={form.data.subgrupo_ids.map(String).includes(String(subgrupo.id))} onChange={() => toggleSubgrupo(subgrupo.id)} />
                                            {subgrupo.nombre}
                                        </label>
                                    ))}
                                    {!delGrupo.length && <p className="text-sm text-slate-500">Este grupo no tiene subgrupos. Aplica a todos los inscritos.</p>}
                                </div>
                                {form.errors.subgrupo_ids && <p className="mt-1 text-xs text-red-600">{form.errors.subgrupo_ids}</p>}
                            </fieldset>

                            <Campo label="Título" hint="Así aparece en la tarjeta. Ejemplo: Salida en bote" error={form.errors.titulo}>
                                <input required maxLength={80} value={form.data.titulo} onChange={(event) => form.setData('titulo', event.target.value)} className={inputClass} />
                            </Campo>
                            <Campo label="Texto" hint="Lo que el padre va a leer. Un dato por línea." error={form.errors.detalle}>
                                <textarea required maxLength={4000} rows={8} value={form.data.detalle} onChange={(event) => form.setData('detalle', event.target.value)} className={inputClass} placeholder={'Sábado 15, de 9:00 a.m. a 12:00 m.\nDura 3 horas. Incluye bote, chaleco y snack.\nAcompaña el coordinador del grupo.'} />
                            </Campo>
                            <Campo label="Si no autoriza" hint="Opcional. Si lo dejas vacío, el padre no ve esta frase." error={form.errors.si_no_autoriza}>
                                <textarea maxLength={280} rows={2} value={form.data.si_no_autoriza} onChange={(event) => form.setData('si_no_autoriza', event.target.value)} className={inputClass} placeholder="No sube al bote. Se queda con el coordinador en el hotel." />
                            </Campo>
                            <Campo label="Fecha límite" hint="Hora de Perú. Si la dejas vacía, pueden responder hasta que la cierres." error={form.errors.fecha_limite}>
                                <input type="datetime-local" value={form.data.fecha_limite || ''} onChange={(event) => form.setData('fecha_limite', event.target.value)} className={inputClass} />
                            </Campo>
                        </div>

                        <button disabled={form.processing} className="mt-6 rounded-xl bg-[#b9272d] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                            {form.processing ? 'Guardando…' : (publicada ? 'Guardar cambios' : 'Guardar borrador')}
                        </button>
                    </section>

                    <aside className="h-fit rounded-3xl border border-amber-200 bg-[#fff8e8] p-5 text-[#3f2a10]">
                        <p className="text-xs font-bold uppercase tracking-wide">Así lo verá el padre</p>
                        <h2 className="mt-2 text-xl font-bold">{form.data.titulo || 'Título'}</h2>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6">{form.data.detalle || 'El texto que leerá el padre.'}</p>
                        {form.data.si_no_autoriza?.trim() && <p className="mt-3 text-sm">Si dice que no: {form.data.si_no_autoriza}</p>}
                    </aside>
                </form>
            </main>
        </AuthenticatedLayout>
    );
}
