import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

const ESTADOS = { borrador: 'Borrador', publicada: 'Publicada', cerrada: 'Cerrada' };

const estadoClass = (estado) => ({
    borrador: 'bg-slate-100 text-slate-700',
    publicada: 'bg-amber-100 text-amber-900',
    cerrada: 'bg-slate-200 text-slate-600',
}[estado] || 'bg-slate-100 text-slate-700');

function formatoFecha(fecha) {
    return fecha
        ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(fecha))
        : 'Sin fecha límite';
}

export default function Index({ autorizaciones = [], subgrupos = [] }) {
    const { flash } = usePage().props;
    const [subgrupoId, setSubgrupoId] = useState('');
    const elegido = subgrupos.find((item) => String(item.id) === String(subgrupoId));
    const visibles = useMemo(() => {
        if (!elegido) {
            return autorizaciones;
        }

        return autorizaciones.filter((item) => {
            if (item.subgrupo_ids?.length) {
                return item.subgrupo_ids.map(String).includes(String(elegido.id));
            }

            return String(item.grupo_id) === String(elegido.grupo_id);
        });
    }, [autorizaciones, elegido]);
    const grupos = [...new Map(subgrupos.map((item) => [item.grupo_id, item.grupo || 'Grupo'])).entries()];

    return (
        <AuthenticatedLayout header="Autorizaciones">
            <Head title="Autorizaciones" />
            <main className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/40 to-amber-50/70 py-7">
                <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
                    <section className="rounded-3xl bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] p-6 text-white shadow-xl sm:p-8">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <h1 className="text-2xl font-bold sm:text-3xl">Autorizaciones</h1>
                                <p className="mt-2 max-w-2xl text-sm text-red-50 sm:text-base">Crea el texto que el padre lee y responde. Si lo cambias después de publicar, tienen que responder otra vez.</p>
                            </div>
                            <Link href={route('autorizaciones.create')} className="rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#9b2025]">Nueva autorización</Link>
                        </div>
                    </section>

                    {flash?.success && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-medium text-emerald-800">{flash.success}</div>}

                    <label className="block max-w-md text-sm font-semibold text-slate-800">
                        Subgrupo
                        <select value={subgrupoId} onChange={(event) => setSubgrupoId(event.target.value)} className="mt-1.5 w-full rounded-xl border-slate-300">
                            <option value="">Todos los subgrupos</option>
                            {grupos.map(([grupoId, grupo]) => (
                                <optgroup key={grupoId} label={grupo}>
                                    {subgrupos.filter((item) => String(item.grupo_id) === String(grupoId)).map((item) => (
                                        <option key={item.id} value={item.id}>{item.nombre}</option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                    </label>

                    <section className="overflow-hidden rounded-3xl border border-white bg-white/90 shadow-sm">
                        <table className="min-w-full text-left text-sm">
                            <thead className="border-b text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Actividad</th>
                                    <th className="px-4 py-3">Estado</th>
                                    <th className="px-4 py-3">Respuestas</th>
                                    <th className="px-4 py-3">Límite (Perú)</th>
                                    <th className="px-4 py-3" />
                                </tr>
                            </thead>
                            <tbody>
                                {visibles.map((item) => (
                                    <tr key={item.id} className="border-b border-slate-100">
                                        <td className="px-4 py-4">
                                            <Link href={route('autorizaciones.show', item.id)} className="font-semibold text-slate-900 hover:text-[#9b2025]">{item.titulo}</Link>
                                            <p className="text-xs text-slate-500">{item.grupo} · {item.finalidad === 'conformidad' ? 'Conformidad · ' : item.finalidad === 'eliminar_cuenta' ? 'Eliminar cuenta · ' : ''}{item.subgrupos?.length ? item.subgrupos.join(', ') : 'Todo el grupo'}{item.tiene_anexo ? ' · con documento' : ''} · versión {item.version}</p>
                                        </td>
                                        <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${estadoClass(item.estado)}`}>{ESTADOS[item.estado] || item.estado}</span></td>
                                        <td className="px-4 py-4 text-slate-600">{item.conteos.autorizados} sí · {item.conteos.no_autorizados} no · {item.conteos.pendientes} pendientes</td>
                                        <td className="px-4 py-4 text-slate-600">{formatoFecha(item.fecha_limite)}</td>
                                        <td className="px-4 py-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (window.confirm('¿Eliminar esta autorización? Se borran también las respuestas y los comprobantes.')) {
                                                        router.delete(route('autorizaciones.destroy', item.id));
                                                    }
                                                }}
                                                className="text-sm font-bold text-red-700"
                                            >
                                                Eliminar
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {!visibles.length && <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">{subgrupoId ? 'Ninguna autorización de este subgrupo.' : 'Todavía no hay autorizaciones.'}</td></tr>}
                            </tbody>
                        </table>
                    </section>
                </div>
            </main>
        </AuthenticatedLayout>
    );
}
