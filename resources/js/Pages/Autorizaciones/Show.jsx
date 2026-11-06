import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { AutorizacionCuerpo } from '@/Components/AutorizacionTarjeta';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

const ESTADOS = { borrador: 'Borrador', publicada: 'Publicada', cerrada: 'Cerrada' };
const RESPUESTA = {
    pendiente: 'bg-amber-100 text-amber-900',
    autorizado: 'bg-emerald-100 text-emerald-800',
    no_autorizado: 'bg-slate-200 text-slate-700',
};

export default function Show({ autorizacion, respuestas = [], subgrupos = [], historico = false, hay_anteriores = false }) {
    const { flash } = usePage().props;
    const [subgrupoId, setSubgrupoId] = useState('');
    const haySinSubgrupo = respuestas.some((fila) => !fila.subgrupo_id);
    const visibles = useMemo(() => {
        if (!subgrupoId) {
            return respuestas;
        }

        if (subgrupoId === 'sin') {
            return respuestas.filter((fila) => !fila.subgrupo_id);
        }

        return respuestas.filter((fila) => String(fila.subgrupo_id) === String(subgrupoId));
    }, [respuestas, subgrupoId]);
    const preguntar = (texto, accion) => {
        if (window.confirm(texto)) accion();
    };

    return (
        <AuthenticatedLayout header="Autorización">
            <Head title={autorizacion.titulo} />
            <main className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/40 to-amber-50/70 py-7">
                <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <section className="rounded-3xl bg-white p-6 shadow-sm">
                        <div className="mb-4 flex justify-end">
                            <Link href={route('autorizaciones.index')} className="text-sm font-semibold text-[#9b2025]">Volver</Link>
                        </div>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <p className="text-sm text-slate-500">{autorizacion.grupo} · {ESTADOS[autorizacion.estado]} · versión {autorizacion.version}</p>
                                <h1 className="mt-1 text-2xl font-bold text-slate-900">{autorizacion.titulo}</h1>
                                {autorizacion.detalle_html && (
                                    <div className="mt-3 max-w-2xl rounded-2xl bg-[#f4f5f7] px-4 py-3">
                                        <AutorizacionCuerpo html={autorizacion.detalle_html} />
                                    </div>
                                )}
                                {autorizacion.anexo_url && (
                                    <p className="mt-2 text-sm">
                                        <a href={autorizacion.anexo_url} target="_blank" rel="noopener" className="font-semibold text-[#9b2025]">Documento: {autorizacion.anexo_nombre}</a>
                                    </p>
                                )}
                                {autorizacion.huella && <p className="mt-2 max-w-2xl break-all text-xs text-slate-400">Huella del texto: {autorizacion.huella}</p>}
                                <p className="mt-2 text-sm text-slate-500">
                                    {autorizacion.alcance?.length ? `Solo: ${autorizacion.alcance.join(', ')}` : 'Todo el grupo'}
                                    {autorizacion.fecha_limite ? ` · Límite: ${autorizacion.fecha_limite}` : ' · Sin fecha límite'}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {autorizacion.estado !== 'cerrada' && <Link href={route('autorizaciones.edit', autorizacion.id)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">Editar</Link>}
                                {autorizacion.puede_publicar && <button type="button" onClick={() => preguntar('¿Publicar? El WhatsApp no sale solo: después usas el botón de avisar.', () => router.post(route('autorizaciones.publicar', autorizacion.id)))} className="rounded-xl bg-[#b9272d] px-4 py-2 text-sm font-bold text-white">Publicar</button>}
                                {autorizacion.puede_avisar && <button type="button" onClick={() => preguntar('¿Enviar por WhatsApp a quienes aún no responden?', () => router.post(route('autorizaciones.reenviar', autorizacion.id)))} className="rounded-xl border border-[#b9272d] px-4 py-2 text-sm font-bold text-[#9b2025]">Avisar por WhatsApp</button>}
                                {autorizacion.puede_cerrar && <button type="button" onClick={() => preguntar('¿Cerrar? Ya no podrán responder.', () => router.post(route('autorizaciones.cerrar', autorizacion.id)))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700">Cerrar</button>}
                                <button type="button" onClick={() => preguntar('¿Eliminar esta autorización? Se borran también las respuestas y los comprobantes.', () => router.delete(route('autorizaciones.destroy', autorizacion.id)))} className="rounded-xl px-4 py-2 text-sm font-bold text-red-700">Eliminar</button>
                            </div>
                        </div>
                        <div className={`mt-5 grid gap-3 ${autorizacion.finalidad === 'eliminar_cuenta' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                            <p className="rounded-2xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-800">{autorizacion.conteos.autorizados} {autorizacion.finalidad === 'eliminar_cuenta' ? 'aceptaron eliminar la cuenta' : autorizacion.finalidad === 'conformidad' ? 'dieron conformidad' : 'autorizaron'}</p>
                            {autorizacion.finalidad !== 'eliminar_cuenta' && <p className="rounded-2xl bg-slate-100 px-4 py-3 font-semibold text-slate-700">{autorizacion.conteos.no_autorizados} {autorizacion.finalidad === 'conformidad' ? 'no dieron conformidad' : 'no autorizaron'}</p>}
                            <p className="rounded-2xl bg-amber-50 px-4 py-3 font-semibold text-amber-900">{autorizacion.conteos.pendientes} pendientes</p>
                        </div>
                    </section>

                    {flash?.success && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-medium text-emerald-800">{flash.success}</div>}
                    {flash?.error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-800">{flash.error}</div>}

                    <section className="rounded-3xl bg-white p-5 shadow-sm sm:p-6">
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">{historico ? 'Todas las versiones' : 'Versión actual'}</h2>
                                <label className="mt-3 block text-sm font-semibold text-slate-700">
                                    Subgrupo
                                    <select value={subgrupoId} onChange={(event) => setSubgrupoId(event.target.value)} className="mt-1 block rounded-xl border-slate-300 text-sm">
                                        <option value="">Todos</option>
                                        {subgrupos.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                                        {haySinSubgrupo && <option value="sin">Sin subgrupo</option>}
                                    </select>
                                </label>
                            </div>
                            <div className="flex gap-3 text-sm font-semibold">
                                {hay_anteriores && !historico && <Link href={route('autorizaciones.show', { autorizacion: autorizacion.id, historico: 1 })} className="text-[#9b2025]">Ver respuestas anteriores</Link>}
                                {historico && <Link href={route('autorizaciones.show', autorizacion.id)} className="text-[#9b2025]">Solo la versión actual</Link>}
                                <a href={route('autorizaciones.exportar', { autorizacion: autorizacion.id, historico: historico ? 1 : 0 })} className="text-slate-600">Descargar CSV</a>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-left text-sm">
                                <thead className="border-b text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-3 py-3">Alumno</th>
                                        <th className="px-3 py-3">Subgrupo</th>
                                        <th className="px-3 py-3">Respuesta</th>
                                        <th className="px-3 py-3">Fecha</th>
                                        <th className="px-3 py-3">Versión</th>
                                        <th className="px-3 py-3">Comprobante</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibles.map((fila) => (
                                        <tr key={fila.id} className="border-b border-slate-100">
                                            <td className="px-3 py-3">
                                                <p className="font-semibold text-slate-800">{fila.alumno}</p>
                                                <p className="text-xs text-slate-500">{fila.documento}{fila.padre ? ` · ${fila.padre}` : ''}{fila.parentesco ? ` (${fila.parentesco})` : ''}</p>
                                            </td>
                                            <td className="px-3 py-3 text-slate-600">{fila.subgrupo || '—'}</td>
                                            <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${RESPUESTA[fila.estado] || ''}`}>{fila.respuesta}</span></td>
                                            <td className="px-3 py-3 text-slate-600">{fila.confirmado_en || '—'}</td>
                                            <td className="px-3 py-3 text-slate-600">{fila.version}</td>
                                            <td className="px-3 py-3">{fila.comprobante_url ? <a href={fila.comprobante_url} className="font-semibold text-[#9b2025]">PDF</a> : '—'}</td>
                                        </tr>
                                    ))}
                                    {!visibles.length && <tr><td colSpan="6" className="px-3 py-8 text-center text-slate-500">{subgrupoId ? 'Nadie de este subgrupo en esta lista.' : 'Todavía no hay alumnos en esta lista. Publica la autorización o vincula a los padres.'}</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </main>
        </AuthenticatedLayout>
    );
}
