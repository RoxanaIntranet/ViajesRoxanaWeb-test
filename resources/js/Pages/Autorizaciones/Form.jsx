import { Head, Link, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import AutorizacionEditor from '@/Components/AutorizacionEditor';
import AutorizacionTarjeta from '@/Components/AutorizacionTarjeta';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

const VACIO = {
    grupo_id: '',
    subgrupo_ids: [],
    finalidad: 'participacion',
    titulo: '',
    detalle: '',
    si_no_autoriza: '',
    fecha_limite: '',
};

function Campo({ label, hint, error, children, bloque = false }) {
    const Etiqueta = bloque ? 'div' : 'label';

    return (
        <Etiqueta className="block">
            <span className="text-sm font-semibold text-slate-800">{label}</span>
            {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
            {children}
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </Etiqueta>
    );
}

const inputClass = 'mt-1.5 w-full rounded-xl border-slate-300';

export default function Form({ autorizacion = null, grupos = [], subgrupos = [], frases = {} }) {
    const publicada = autorizacion?.estado === 'publicada';
    const form = useForm({ ...VACIO, ...(autorizacion || {}), subgrupo_ids: autorizacion?.subgrupo_ids || [], finalidad: autorizacion?.finalidad || 'participacion' });
    const [vista, setVista] = useState(autorizacion?.detalle || '');
    const [caracteres, setCaracteres] = useState(null);
    const [errorVista, setErrorVista] = useState('');
    const [archivo, setArchivo] = useState(null);
    const [quitar, setQuitar] = useState(false);
    const delGrupo = subgrupos.filter((item) => String(item.grupo_id) === String(form.data.grupo_id));
    const esEliminar = form.data.finalidad === 'eliminar_cuenta';
    const documentoNombre = esEliminar ? '' : (archivo?.name || (!quitar ? autorizacion?.anexo_nombre : ''));
    const tieneDocumento = Boolean(documentoNombre);
    const claveFrase = esEliminar
        ? 'eliminar_cuenta'
        : form.data.finalidad === 'conformidad'
            ? (tieneDocumento ? 'conformidad_anexo' : 'conformidad')
            : (tieneDocumento ? 'participacion_anexo' : 'participacion');
    const frase = frases[claveFrase] || frases.participacion || {};
    const confirmacion = (frase.confirmacion || '')
        .replaceAll('{apoderado}', '[Nombre del apoderado]')
        .replaceAll('{hijo}', '[Nombre del alumno]');

    const toggleSubgrupo = (id) => {
        const actual = form.data.subgrupo_ids.map(String);
        form.setData('subgrupo_ids', actual.includes(String(id))
            ? form.data.subgrupo_ids.filter((item) => String(item) !== String(id))
            : [...form.data.subgrupo_ids, id]);
    };

    useEffect(() => {
        const control = new AbortController();
        const espera = setTimeout(async () => {
            try {
                const response = await fetch(route('autorizaciones.vista-previa'), {
                    method: 'POST',
                    signal: control.signal,
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    body: JSON.stringify({ detalle: form.data.detalle }),
                });
                const data = await response.json();
                if (!response.ok) {
                    setErrorVista(data?.message || 'No se pudo preparar la vista.');
                    return;
                }
                setErrorVista('');
                setVista(data.html || '');
                setCaracteres(data.caracteres ?? 0);
            } catch (error) {
                if (error?.name !== 'AbortError') {
                    setErrorVista('No se pudo preparar la vista.');
                }
            }
        }, 350);

        return () => {
            clearTimeout(espera);
            control.abort();
        };
    }, [form.data.detalle]);

    const submit = (event) => {
        event.preventDefault();
        form.clearErrors('anexo');
        form.transform((data) => {
            const payload = {
                grupo_id: data.grupo_id,
                subgrupo_ids: data.subgrupo_ids,
                finalidad: data.finalidad,
                titulo: data.titulo,
                detalle: data.detalle,
                si_no_autoriza: data.finalidad === 'eliminar_cuenta' ? '' : data.si_no_autoriza,
                fecha_limite: data.fecha_limite,
                quitar_anexo: data.finalidad === 'eliminar_cuenta' || quitar ? 1 : 0,
            };

            if (archivo && data.finalidad !== 'eliminar_cuenta') {
                payload.anexo = archivo;
            }

            if (autorizacion) {
                payload._method = 'put';
            }

            return payload;
        });

        const opciones = { forceFormData: true };

        if (autorizacion) {
            form.post(route('autorizaciones.update', autorizacion.id), opciones);
            return;
        }

        form.post(route('autorizaciones.store'), opciones);
    };

    return (
        <AuthenticatedLayout header="Autorización">
            <Head title={autorizacion ? 'Editar autorización' : 'Nueva autorización'} />
            <main className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/40 to-amber-50/70 py-7">
                <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:px-8">
                    <section className="rounded-3xl border border-white bg-white/90 p-5 shadow-sm sm:p-7">
                        <div className="mb-5 flex items-center justify-between gap-3">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900">{autorizacion ? 'Editar autorización' : 'Nueva autorización'}</h1>
                                <p className="mt-1 text-sm text-slate-500">Escribe como se lo dirías a un padre. Pocas palabras y una idea por línea.</p>
                            </div>
                            <Link href={autorizacion ? route('autorizaciones.show', autorizacion.id) : route('autorizaciones.index')} className="text-sm font-semibold text-[#9b2025]">Volver</Link>
                        </div>

                        {publicada && <p className="mb-5 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950">Ya está publicada. Si cambias el texto o el PDF, los padres tienen que responder otra vez. El grupo ya no se cambia.</p>}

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

                            <fieldset>
                                <legend className="text-sm font-semibold text-slate-800">Qué responde el padre</legend>
                                <div className="mt-2 grid gap-2">
                                    <label className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                                        <input type="radio" name="finalidad" className="mt-1" checked={form.data.finalidad === 'participacion'} onChange={() => form.setData('finalidad', 'participacion')} />
                                        <span><span className="font-semibold">Autoriza una actividad.</span> Sirve para una salida, un horario o un lugar distinto.</span>
                                    </label>
                                    <label className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                                        <input type="radio" name="finalidad" className="mt-1" checked={form.data.finalidad === 'conformidad'} onChange={() => form.setData('finalidad', 'conformidad')} />
                                        <span><span className="font-semibold">Da conformidad.</span> Puede ser solo el mensaje, o el mensaje más un PDF.</span>
                                    </label>
                                    <label className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                                        <input type="radio" name="finalidad" className="mt-1" checked={esEliminar} onChange={() => form.setData({ ...form.data, finalidad: 'eliminar_cuenta', si_no_autoriza: '' })} />
                                        <span><span className="font-semibold">Elimina la cuenta.</span> Solo un mensaje. El padre acepta y luego confirma que se borra su cuenta y la de su hijo.</span>
                                    </label>
                                </div>
                            </fieldset>

                            <Campo label="Título" hint="Así aparece en la tarjeta. Ejemplo: Constancia del viaje a Punta Cana" error={form.errors.titulo}>
                                <input required maxLength={80} value={form.data.titulo} onChange={(event) => form.setData('titulo', event.target.value)} className={inputClass} />
                            </Campo>
                            <Campo bloque label="Texto" hint={esEliminar ? 'Este mensaje es lo único que lee el padre antes de aceptar eliminar su cuenta y la de su hijo.' : form.data.finalidad === 'conformidad' ? 'Este texto es el mensaje. Si además subes un PDF, el padre lo abre en el celular antes de responder.' : 'Negrita, cursiva y dos tamaños. El padre ve este mismo formato. No hay color ni tamaño libre: así no se esconde una frase.'} error={form.errors.detalle}>
                                <AutorizacionEditor value={form.data.detalle} onChange={(html) => form.setData('detalle', html)} />
                                <span className="mt-1 block text-xs text-slate-500">{caracteres === null ? '' : `${caracteres} de 4000 caracteres`}</span>
                            </Campo>
                            {!esEliminar && <Campo label="Documento PDF" hint="Opcional. El mensaje puede ir solo, o con este archivo. Si lo adjuntas, el padre lo abre en el celular antes de responder. Máximo 5 MB." error={form.errors.anexo}>
                                <input
                                    type="file"
                                    accept="application/pdf,.pdf"
                                    className="mt-1.5 block w-full text-sm"
                                    onChange={(event) => {
                                        setArchivo(event.target.files?.[0] || null);
                                        setQuitar(false);
                                        form.clearErrors('anexo');
                                    }}
                                />
                                {documentoNombre && (
                                    <p className="mt-2 text-sm text-slate-600">
                                        {autorizacion?.anexo_url && !archivo && !quitar
                                            ? <a href={autorizacion.anexo_url} target="_blank" rel="noopener" className="font-semibold text-[#9b2025]">{documentoNombre}</a>
                                            : documentoNombre}
                                    </p>
                                )}
                                {autorizacion?.anexo_nombre && !archivo && (
                                    <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                                        <input type="checkbox" checked={quitar} onChange={(event) => setQuitar(event.target.checked)} />
                                        Quitar el documento
                                    </label>
                                )}
                            </Campo>}
                            {!esEliminar && <Campo label={frase.si_no || 'Si no autoriza'} hint="Opcional. Si lo dejas vacío, el padre no ve esta frase." error={form.errors.si_no_autoriza}>
                                <textarea maxLength={280} rows={2} value={form.data.si_no_autoriza} onChange={(event) => form.setData('si_no_autoriza', event.target.value)} className={inputClass} placeholder="No sube al bote. Se queda con el coordinador en el hotel." />
                            </Campo>}
                            <Campo label="Fecha límite" hint="Hora de Perú. Si la dejas vacía, pueden responder hasta que la cierres." error={form.errors.fecha_limite}>
                                <input type="datetime-local" value={form.data.fecha_limite || ''} onChange={(event) => form.setData('fecha_limite', event.target.value)} className={inputClass} />
                            </Campo>
                        </div>

                        <button disabled={form.processing} className="mt-6 rounded-xl bg-[#b9272d] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                            {form.processing ? 'Guardando…' : (publicada ? 'Guardar cambios' : 'Guardar borrador')}
                        </button>
                    </section>

                    <aside className="h-fit">
                        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Así lo verá el padre</p>
                        {errorVista && <p className="mb-2 text-sm font-semibold text-red-700">{errorVista}</p>}
                        <AutorizacionTarjeta
                            titulo={form.data.titulo}
                            estado="pendiente"
                            alumno="[Nombre del alumno]"
                            apoderado="[Nombre del apoderado]"
                            parentesco="Madre"
                            html={vista}
                            declaracion={frase.declaracion}
                            siNoAutoriza={esEliminar ? '' : form.data.si_no_autoriza?.trim()}
                            tituloTexto={frase.titulo_texto}
                            tituloBloque={frase.titulo_bloque}
                            prefijoSiNo={frase.si_no}
                        >
                            {tieneDocumento && (
                                <p className="mt-5 rounded-2xl bg-slate-100 px-4 py-3 text-base font-semibold text-slate-800">Abrir el documento: {documentoNombre}</p>
                            )}
                            <label className="mt-5 flex items-start gap-3 text-lg font-semibold leading-7 text-slate-900">
                                <span className="mt-1 h-6 w-6 shrink-0 rounded-full border-2 border-slate-300" />
                                {frase.casilla}
                            </label>
                            <div className="mt-4 grid gap-3">
                                <span className="flex min-h-14 items-center justify-center rounded-full bg-[#eceff3] px-4 text-center text-lg font-semibold text-slate-400">{frase.si || 'Autorizar participación'}</span>
                                {esEliminar ? (
                                    confirmacion ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-base leading-7 text-amber-950">{confirmacion} Luego confirma con un código de 6 números.</p> : null
                                ) : (
                                    <span className="flex min-h-14 items-center justify-center rounded-full border border-slate-300 bg-white px-4 text-center text-lg font-semibold text-slate-900">{frase.no || 'No autorizo la participación'}</span>
                                )}
                            </div>
                        </AutorizacionTarjeta>
                    </aside>
                </form>
            </main>
        </AuthenticatedLayout>
    );
}
