import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Activity, ArrowRight, CalendarDays, Clock3, MapPin, Radio, ScanLine, ShieldCheck, Sparkles, Users } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

const statusLabels = { en_curso: 'En curso', proximo: 'Próximo', finalizado: 'Finalizado' };
const statusStyles = {
    en_curso: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    proximo: 'bg-sky-100 text-sky-800 ring-sky-200',
    finalizado: 'bg-slate-100 text-slate-700 ring-slate-200',
};
const visibilityLabels = { child: 'Recorrido del estudiante', luggage: 'Seguimiento de maleta', internal: 'Registro interno' };

function formatActivation(value) {
    if (!value) return 'hace unos instantes';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'hace unos instantes' : date.toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function StatCard({ icon: Icon, label, value, tone }) {
    return <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={19} /></span><strong className="text-2xl text-slate-950">{value}</strong></div><p className="mt-3 text-sm font-semibold text-slate-700">{label}</p></div>;
}

function AvisosCard({ avisos = [] }) {
    if (!avisos.length) {
        return <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500"><ScanLine size={27} /></span><div className="min-w-0 flex-1"><span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">ESPERANDO EL PRÓXIMO AVISO</span><h2 className="mt-2 text-xl font-bold text-slate-950">Puedes consultar las fichas</h2><p className="mt-1 text-sm leading-6 text-slate-600">Cuando administración active un aviso en tu subgrupo, aparecerá aquí qué pulsera escanear y qué mensaje se enviará.</p></div></div></section>;
    }

    return (
        <section className="relative overflow-hidden rounded-3xl border border-red-100 bg-white shadow-lg shadow-red-950/5">
            <div className="absolute right-0 top-0 h-36 w-36 rounded-bl-full bg-red-50" />
            <div className="relative p-5 sm:p-6">
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                        LISTO PARA ESCANEAR
                    </span>
                </div>
                <ul className="mt-4 space-y-3">
                    {avisos.map((aviso) => (
                        <li key={aviso.id} className="flex flex-col gap-3 rounded-2xl bg-rose-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-start gap-3">
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white">
                                    <Radio size={20} />
                                </span>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold uppercase tracking-wide text-red-600">{aviso.subgrupo}</p>
                                    <h2 className="mt-1 text-lg font-bold text-slate-950">{aviso.name}</h2>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:min-w-[280px]">
                                <div className="rounded-xl bg-white p-3">
                                    <span className="text-[11px] font-bold uppercase tracking-wide text-red-600">La familia verá</span>
                                    <strong className="mt-1 block text-sm leading-5 text-slate-800">{visibilityLabels[aviso.visibility] || 'Seguimiento'}</strong>
                                </div>
                                <div className="rounded-xl bg-white p-3">
                                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Activado</span>
                                    <strong className="mt-1 block text-sm leading-5 text-slate-800">{formatActivation(aviso.activated_at)}</strong>
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white">1</span>
                    <span><strong>Solo escanea la pulsera.</strong> Cada subgrupo envía su propio aviso.</span>
                </div>
            </div>
        </section>
    );
}

function SubgroupCard({ subgroup }) {
    const packageName = subgroup.paquete?.nombre || 'Viaje asignado';
    const destination = subgroup.paquete?.destino || 'Destino por confirmar';
    return <Link href={route('dashboard-tc.subgrupo.show', subgroup.id)} className="group block overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-lg"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.13em] text-red-600">{subgroup.nombre}</p><h3 className="mt-1 truncate text-lg font-bold text-slate-950">{packageName}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={15} />{destination}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusStyles[subgroup.status] || statusStyles.finalizado}`}>{statusLabels[subgroup.status] || 'Pendiente'}</span></div><div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm"><div><span className="block text-xs text-slate-400">Grupo</span><strong className="mt-1 block truncate text-slate-700">{subgroup.grupo_nombre}</strong></div><div><span className="block text-xs text-slate-400">Inscritos</span><strong className="mt-1 block text-slate-700">{subgroup.inscripciones_count} / {subgroup.capacidad_maxima || '∞'}</strong></div></div><div className="mt-4 flex items-center justify-between text-sm font-bold text-red-700"><span>Ver estudiantes</span><ArrowRight size={18} className="transition-transform group-hover:translate-x-1" /></div></Link>;
}

export default function TcDashboard({ auth, subgrupos = [], totales = {}, avisos = [] }) {
    const [filter, setFilter] = useState('todos');
    const filteredGroups = useMemo(() => subgrupos.filter((subgroup) => filter === 'todos' || subgroup.status === filter), [subgrupos, filter]);

    useEffect(() => {
        const timer = window.setInterval(() => router.reload({ only: ['avisos'], preserveScroll: true, preserveState: true }), 15_000);
        return () => window.clearInterval(timer);
    }, []);

    const stats = [
        { label: 'Subgrupos asignados', value: totales.subgrupos || 0, icon: Users, tone: 'bg-red-50 text-red-700' },
        { label: 'Viajes en curso', value: totales.en_curso || 0, icon: Activity, tone: 'bg-emerald-50 text-emerald-700' },
        { label: 'Próximos viajes', value: totales.proximos || 0, icon: CalendarDays, tone: 'bg-sky-50 text-sky-700' },
        { label: 'Estudiantes', value: totales.inscritos || 0, icon: Users, tone: 'bg-violet-50 text-violet-700' },
    ];

    return <AuthenticatedLayout user={auth.user} header={<span className="text-lg font-bold text-slate-800">Mi panel de viaje</span>}><Head title="Mi panel de viaje" /><main className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-[#fff7f5] via-[#fffaf4] to-[#fffdf8] px-4 py-6 sm:px-6 sm:py-8"><div className="mx-auto max-w-7xl space-y-6"><header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-red-700 shadow-sm ring-1 ring-red-100"><ShieldCheck size={14} />TU ESPACIO DE TRABAJO</p><h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Hola, {auth.user.name}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Aquí verás el aviso vivo de tus subgrupos y los grupos que tienes a tu cargo.</p></div><div className="flex flex-wrap items-center gap-2"><Link href={route('avisos-programados.index')} className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700"><Clock3 size={18} />Programar aviso</Link><div className="flex items-center gap-2 rounded-2xl border border-white bg-white px-4 py-3 text-sm text-slate-600 shadow-sm"><Clock3 size={18} className="text-red-600" /><span>Se actualiza solo.</span></div></div></header><AvisosCard avisos={avisos} /><section className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map((stat) => <StatCard key={stat.label} {...stat} />)}</section><section className="rounded-3xl border border-white bg-white/90 p-4 shadow-sm sm:p-6"><div className="flex flex-col gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center md:justify-between"><div><h2 className="text-xl font-bold text-slate-950">Mis grupos</h2><p className="mt-1 text-sm text-slate-500">Entra a un grupo para ver a sus estudiantes.</p></div>{subgrupos.length > 0 && <div className="flex flex-wrap gap-2">{[['todos', 'Todos'], ['en_curso', 'En curso'], ['proximo', 'Próximos'], ['finalizado', 'Finalizados']].map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`min-h-10 rounded-xl px-4 text-sm font-bold transition ${filter === value ? 'bg-red-600 text-white shadow-md shadow-red-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{label}</button>)}</div>}</div>{filteredGroups.length > 0 ? <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filteredGroups.map((subgroup) => <SubgroupCard key={subgroup.id} subgroup={subgroup} />)}</div> : <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-14 text-center"><span className="grid h-16 w-16 place-items-center rounded-3xl bg-red-50 text-red-600"><Users size={29} /></span><h3 className="mt-5 text-lg font-bold text-slate-950">{subgrupos.length ? 'No hay grupos para este filtro' : 'Aún no tienes grupos asignados'}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{subgrupos.length ? 'Elige otro filtro para ver los grupos disponibles.' : 'Cuando administración te asigne a un grupo, aparecerá aquí con los estudiantes a tu cargo.'}</p>{!subgrupos.length && <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600"><Sparkles size={17} className="text-red-600" />Mientras tanto, revisa el estado del escaneo arriba.</div>}</div>}</section></div></main></AuthenticatedLayout>;
}
