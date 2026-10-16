import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    CheckCircle2,
    Clock3,
    Edit3,
    LogIn,
    LogOut,
    MessageCircle,
    Plus,
    Power,
    Radio,
    ScanLine,
    ShieldCheck,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Modal from '@/Components/Modal';
import { showToast } from '@/utils/swal';

const TYPE_META = {
    arrival: { label: 'Llegada', icon: LogIn, color: 'green' },
    departure: { label: 'Salida', icon: LogOut, color: 'orange' },
    custom: { label: 'Personalizado', icon: Sparkles, color: 'red' },
};

const COLOR_STYLES = {
    red: {
        card: 'border-red-200 bg-red-50/50',
        icon: 'bg-red-100 text-red-700',
        badge: 'bg-red-100 text-red-700',
        button: 'bg-red-600 hover:bg-red-700 focus:ring-red-200',
        dot: 'bg-red-500',
    },
    green: {
        card: 'border-emerald-200 bg-emerald-50/50',
        icon: 'bg-emerald-100 text-emerald-700',
        badge: 'bg-emerald-100 text-emerald-700',
        button: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-200',
        dot: 'bg-emerald-500',
    },
    orange: {
        card: 'border-orange-200 bg-orange-50/50',
        icon: 'bg-orange-100 text-orange-700',
        badge: 'bg-orange-100 text-orange-700',
        button: 'bg-orange-500 hover:bg-orange-600 focus:ring-orange-200',
        dot: 'bg-orange-500',
    },
};

const PRESETS = {
    arrival: {
        name: 'Entrada',
        type: 'arrival',
        color: 'green',
        message: 'Hola {padre}, te confirmamos que {hijo} llegó correctamente. Ya se encuentra con su grupo {grupo}.',
    },
    departure: {
        name: 'Salida',
        type: 'departure',
        color: 'orange',
        message: 'Hola {padre}, te avisamos que {hijo} acaba de salir con el grupo {grupo}.',
    },
};

function formatDate(value) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('es-PE', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(new Date(value));
}

function ModeForm({ show, mode, onClose }) {
    const initial = mode ?? { name: '', type: 'custom', color: 'red', message: '' };
    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(initial);

    useEffect(() => {
        if (!show) return;
        clearErrors();
        setData(mode ?? { name: '', type: 'custom', color: 'red', message: '' });
    }, [show, mode?.id]);

    const submit = (event) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        };
        mode ? put(route('nfc-modes.update', mode.id), options) : post(route('nfc-modes.store'), options);
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="2xl">
            <form onSubmit={submit} className="overflow-hidden rounded-2xl bg-white">
                <div className="flex items-start justify-between border-b border-gray-100 px-5 py-5 sm:px-7">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-600">Modo automático</p>
                        <h2 className="mt-1 text-2xl font-bold text-gray-950">{mode ? 'Editar modo' : 'Crear un modo NFC'}</h2>
                        <p className="mt-1 text-sm text-gray-500">Prepara el mensaje que saldrá al escanear una pulsera.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Cerrar">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-5 px-5 py-6 sm:px-7">
                    {!mode && (
                        <div>
                            <p className="mb-2 text-sm font-semibold text-gray-800">Empezar con una plantilla</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {Object.entries(PRESETS).map(([key, preset]) => {
                                    const Icon = TYPE_META[key].icon;
                                    return (
                                        <button key={key} type="button" onClick={() => setData(preset)} className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-left transition hover:border-red-200 hover:bg-red-50/40">
                                            <span className={`grid h-10 w-10 place-items-center rounded-xl ${COLOR_STYLES[preset.color].icon}`}><Icon className="h-5 w-5" /></span>
                                            <span><strong className="block text-sm text-gray-900">{preset.name}</strong><span className="text-xs text-gray-500">Mensaje listo para editar</span></span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block">
                            <span className="text-sm font-semibold text-gray-800">Nombre del modo</span>
                            <input value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={80} placeholder="Ej. Llegada al hotel" className="mt-2 w-full rounded-xl border-gray-300 text-sm focus:border-red-500 focus:ring-red-200" />
                            {errors.name && <span className="mt-1 block text-xs text-red-600">{errors.name}</span>}
                        </label>
                        <label className="block">
                            <span className="text-sm font-semibold text-gray-800">Tipo de evento</span>
                            <select value={data.type} onChange={(e) => setData('type', e.target.value)} className="mt-2 w-full rounded-xl border-gray-300 text-sm focus:border-red-500 focus:ring-red-200">
                                <option value="arrival">Llegada</option>
                                <option value="departure">Salida</option>
                                <option value="custom">Personalizado</option>
                            </select>
                            {errors.type && <span className="mt-1 block text-xs text-red-600">{errors.type}</span>}
                        </label>
                    </div>

                    <div>
                        <span className="text-sm font-semibold text-gray-800">Color para identificarlo</span>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {['red', 'green', 'orange'].map((color) => (
                                <button key={color} type="button" onClick={() => setData('color', color)} className={`flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${data.color === color ? `${COLOR_STYLES[color].card} ring-2 ring-offset-1 ring-gray-200` : 'border-gray-200 bg-white text-gray-600'}`}>
                                    <span className={`h-3 w-3 rounded-full ${COLOR_STYLES[color].dot}`} />
                                    {color === 'red' ? 'Rojo' : color === 'green' ? 'Verde' : 'Naranja'}
                                </button>
                            ))}
                        </div>
                    </div>

                    <label className="block">
                        <span className="text-sm font-semibold text-gray-800">Mensaje de WhatsApp</span>
                        <textarea value={data.message} onChange={(e) => setData('message', e.target.value)} rows={5} maxLength={1500} placeholder="Escribe el mensaje que recibirá cada padre…" className="mt-2 w-full resize-y rounded-xl border-gray-300 text-sm leading-6 focus:border-red-500 focus:ring-red-200" />
                        <span className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-gray-500">
                            <span>Variables: {'{padre}'} · {'{hijo}'} · {'{grupo}'} · {'{subgrupo}'} · {'{hora}'}</span>
                            <span>{data.message.length}/1500</span>
                        </span>
                        {errors.message && <span className="mt-1 block text-xs text-red-600">{errors.message}</span>}
                    </label>

                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                        El modo se guarda apagado. Podrás revisarlo y activarlo cuando empiece el evento.
                    </div>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
                    <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-700 hover:bg-gray-100">Cancelar</button>
                    <button type="submit" disabled={processing} className="min-h-11 rounded-xl bg-red-600 px-6 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{processing ? 'Guardando…' : mode ? 'Guardar cambios' : 'Crear modo'}</button>
                </div>
            </form>
        </Modal>
    );
}

export default function GestionModos({ modes = [], recentScans = [] }) {
    const { flash } = usePage().props;
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const activeMode = useMemo(() => modes.find((mode) => mode.is_active), [modes]);

    useEffect(() => {
        if (flash?.success) showToast(flash.success, 'success', 'top-end');
        if (flash?.error) showToast(flash.error, 'error', 'top-end');
    }, [flash?.success, flash?.error]);

    const toggleMode = (mode) => {
        router.patch(route(mode.is_active ? 'nfc-modes.deactivate' : 'nfc-modes.activate', mode.id), {}, { preserveScroll: true });
    };

    const removeMode = (mode) => {
        if (!window.confirm(`¿Eliminar el modo “${mode.name}”?`)) return;
        router.delete(route('nfc-modes.destroy', mode.id), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout header="Modos NFC">
            <Head title="Modos NFC" />
            <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-7 sm:py-10">
                <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6 lg:px-8">
                    <section className="relative overflow-hidden rounded-3xl bg-[#8f252a] px-6 py-7 text-white shadow-xl sm:px-8 sm:py-9">
                        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full bg-white/10" />
                        <div className="absolute -bottom-20 right-28 h-44 w-44 rounded-full bg-orange-300/10" />
                        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                            <div className="max-w-2xl">
                                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-red-100"><Radio className="h-4 w-4" />Operación en tiempo real</div>
                                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mensajes automáticos al escanear</h1>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-red-50/90 sm:text-base">Activa un evento y cada pulsera de estudiante escaneada por un administrador enviará el mensaje preparado a su padre.</p>
                            </div>
                            <button type="button" onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#8f252a] shadow-lg transition hover:-translate-y-0.5 hover:bg-red-50">
                                <Plus className="h-5 w-5" />Crear modo
                            </button>
                        </div>
                    </section>

                    <section className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${activeMode ? COLOR_STYLES[activeMode.color].card : 'border-gray-200 bg-white'}`}>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-4">
                                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${activeMode ? COLOR_STYLES[activeMode.color].icon : 'bg-gray-100 text-gray-500'}`}>
                                    {activeMode ? <ScanLine className="h-6 w-6" /> : <Power className="h-6 w-6" />}
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg font-bold text-gray-950">{activeMode ? `Modo ${activeMode.name} activo` : 'Operación normal'}</h2>
                                        {activeMode && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${COLOR_STYLES[activeMode.color].badge}`}>EN VIVO</span>}
                                    </div>
                                    <p className="mt-1 text-sm leading-6 text-gray-600">{activeMode ? 'Todos los administradores enviarán este aviso automáticamente al escanear.' : 'Los escaneos abren la ficha y mantienen disponibles todas las acciones manuales.'}</p>
                                </div>
                            </div>
                            {activeMode && <button type="button" onClick={() => toggleMode(activeMode)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-800 hover:bg-gray-50"><Power className="h-4 w-4" />Desactivar modo</button>}
                        </div>
                    </section>

                    <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_360px]">
                        <section>
                            <div className="mb-4 flex items-center justify-between">
                                <div><h2 className="text-xl font-bold text-gray-950">Modos guardados</h2><p className="mt-1 text-sm text-gray-500">Solo uno puede estar activo a la vez.</p></div>
                                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-gray-600 shadow-sm ring-1 ring-gray-200">{modes.length}</span>
                            </div>
                            {modes.length ? (
                                <div className="grid gap-4 md:grid-cols-2">
                                    {modes.map((mode) => {
                                        const meta = TYPE_META[mode.type] ?? TYPE_META.custom;
                                        const Icon = meta.icon;
                                        const styles = COLOR_STYLES[mode.color] ?? COLOR_STYLES.red;
                                        return (
                                            <article key={mode.id} className={`flex min-h-[280px] flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${mode.is_active ? styles.card : 'border-gray-200'}`}>
                                                <div className="flex items-start justify-between gap-3">
                                                    <span className={`grid h-11 w-11 place-items-center rounded-xl ${styles.icon}`}><Icon className="h-5 w-5" /></span>
                                                    <div className="flex gap-1">
                                                        <button type="button" onClick={() => { setEditing(mode); setFormOpen(true); }} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label={`Editar ${mode.name}`}><Edit3 className="h-4 w-4" /></button>
                                                        <button type="button" disabled={mode.is_active} onClick={() => removeMode(mode)} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Eliminar ${mode.name}`}><Trash2 className="h-4 w-4" /></button>
                                                    </div>
                                                </div>
                                                <div className="mt-4 flex items-center gap-2"><h3 className="text-lg font-bold text-gray-950">{mode.name}</h3>{mode.is_active && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}>ACTIVO</span>}</div>
                                                <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-600">{mode.message}</p>
                                                <div className="mt-auto pt-5">
                                                    <div className="mb-3 flex items-center justify-between text-xs text-gray-500"><span>{meta.label}</span><span>{mode.scans_count} escaneos</span></div>
                                                    <button type="button" onClick={() => toggleMode(mode)} className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus:outline-none focus:ring-4 ${mode.is_active ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50' : `${styles.button} text-white`}`}>
                                                        <Power className="h-4 w-4" />{mode.is_active ? 'Desactivar' : 'Activar para todos'}
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center"><ScanLine className="mx-auto h-10 w-10 text-gray-300" /><h3 className="mt-4 font-bold text-gray-900">Aún no hay modos</h3><p className="mt-1 text-sm text-gray-500">Crea Entrada, Salida o cualquier evento operativo.</p></div>
                            )}
                        </section>

                        <aside className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700"><Activity className="h-5 w-5" /></span><div><h2 className="font-bold text-gray-950">Actividad reciente</h2><p className="text-xs text-gray-500">Últimos escaneos automáticos</p></div></div>
                            <div className="mt-5 space-y-1">
                                {recentScans.length ? recentScans.map((scan) => (
                                    <div key={scan.id} className="flex gap-3 border-b border-gray-100 py-3 last:border-0">
                                        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${scan.status === 'queued' ? 'bg-emerald-500' : scan.status === 'failed' ? 'bg-red-500' : 'bg-amber-500'}`} />
                                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-gray-900">{scan.student || 'Estudiante sin vincular'}</p><p className="mt-0.5 text-xs text-gray-500">{scan.mode} · {scan.scanner || 'Administrador'}</p><p className="mt-1 flex items-center gap-1 text-[11px] text-gray-400"><Clock3 className="h-3 w-3" />{formatDate(scan.created_at)}</p></div>
                                        {scan.status === 'queued' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                                    </div>
                                )) : <p className="py-10 text-center text-sm text-gray-500">Los envíos aparecerán aquí.</p>}
                            </div>
                            <div className="mt-5 rounded-xl bg-slate-50 p-4"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" /><p className="text-xs leading-5 text-slate-600">Una protección breve evita mensajes duplicados si la misma pulsera se abre varias veces seguidas.</p></div></div>
                        </aside>
                    </div>
                </div>
            </div>
            <ModeForm show={formOpen} mode={editing} onClose={() => { setFormOpen(false); setEditing(null); }} />
        </AuthenticatedLayout>
    );
}
