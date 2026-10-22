import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    CheckCircle2,
    Clock3,
    ChevronDown,
    ChevronUp,
    Edit3,
    LogIn,
    LogOut,
    MessageCircle,
    GripVertical,
    Plus,
    Power,
    Radio,
    ScanLine,
    Send,
    ShieldCheck,
    Sparkles,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Modal from '@/Components/Modal';
import { BotonesHuecosMensaje, useInsercionHueco } from '@/Components/HuecosMensaje';
import { showConfirm, showToast } from '@/utils/swal';

const TYPE_META = {
    arrival: { label: 'Llegada', icon: LogIn, color: 'green' },
    departure: { label: 'Salida', icon: LogOut, color: 'orange' },
    custom: { label: 'Personalizado', icon: Sparkles, color: 'red' },
};

const COLOR_STYLES = {
    red: {
        card: 'border-red-200 bg-gradient-to-br from-white via-red-50/70 to-orange-50/60',
        icon: 'bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-md shadow-red-200',
        badge: 'border border-red-200 bg-red-100 text-red-700',
        button: 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 focus:ring-red-200 shadow-md shadow-red-100',
        dot: 'bg-red-500',
        accent: 'from-red-500 via-rose-500 to-orange-400',
        soft: 'border-red-200 bg-red-50 text-red-700',
    },
    green: {
        card: 'border-emerald-200 bg-gradient-to-br from-white via-emerald-50/80 to-lime-50/60',
        icon: 'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-md shadow-emerald-200',
        badge: 'border border-emerald-200 bg-emerald-100 text-emerald-700',
        button: 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 focus:ring-emerald-200 shadow-md shadow-emerald-100',
        dot: 'bg-emerald-500',
        accent: 'from-emerald-500 via-green-500 to-lime-400',
        soft: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    orange: {
        card: 'border-orange-200 bg-gradient-to-br from-white via-orange-50/80 to-amber-50/70',
        icon: 'bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-200',
        badge: 'border border-orange-200 bg-orange-100 text-orange-700',
        button: 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 focus:ring-orange-200 shadow-md shadow-orange-100',
        dot: 'bg-orange-500',
        accent: 'from-orange-500 via-amber-500 to-yellow-400',
        soft: 'border-orange-200 bg-orange-50 text-orange-700',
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
    const initial = mode ?? { name: '', type: 'custom', color: 'red', message: '', visibility: 'internal' };
    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(initial);
    const messageInput = useInsercionHueco(data.message, value => setData('message', value));

    useEffect(() => {
        if (!show) return;
        clearErrors();
        setData(mode ?? { name: '', type: 'custom', color: 'red', message: '', visibility: 'internal' });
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
            <form onSubmit={submit} className="overflow-hidden rounded-3xl bg-white">
                <div className="relative flex items-start justify-between overflow-hidden border-b border-red-100 bg-gradient-to-br from-red-50 via-orange-50/70 to-white px-5 py-5 sm:px-7">
                    <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-orange-200/30 blur-2xl" />
                    <div className="relative z-10">
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-red-600 shadow-sm"><Sparkles className="h-3.5 w-3.5" />Modo automático</p>
                        <h2 className="mt-1 text-2xl font-bold text-gray-950">{mode ? 'Editar modo' : 'Crear un modo NFC'}</h2>
                        <p className="mt-1 text-sm text-gray-500">Prepara el mensaje que saldrá al escanear una pulsera.</p>
                    </div>
                    <button type="button" onClick={onClose} className="relative z-10 rounded-xl p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-200" aria-label="Cerrar">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-5 px-5 py-6 sm:px-7">
                    {!mode && (
                        <div className="rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50/80 to-red-50/60 p-4">
                            <p className="mb-2 text-sm font-semibold text-gray-800">Empezar con una plantilla</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {Object.entries(PRESETS).map(([key, preset]) => {
                                    const Icon = TYPE_META[key].icon;
                                    return (
                                        <button key={key} type="button" onClick={() => setData({ ...data, ...preset })} className={`group flex items-center gap-3 rounded-xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${COLOR_STYLES[preset.color].card}`}>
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

                    <fieldset>
                        <legend className="text-sm font-semibold text-gray-800">Visibilidad del punto de control</legend>
                        <div className="mt-2 flex flex-wrap gap-2">
                            {[['child', 'Visualizar Hijo'], ['luggage', 'Visualizar Maleta'], ['internal', 'No visualizar']].map(([value, label]) => <button key={value} type="button" aria-pressed={data.visibility === value} onClick={() => setData('visibility', value)} className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${data.visibility === value ? 'border-red-600 bg-red-50 text-red-700' : 'border-gray-200 bg-white text-gray-600'}`}>{label}</button>)}
                        </div>
                        {errors.visibility && <p className="mt-1 text-xs text-red-600">{errors.visibility}</p>}
                    </fieldset>
                    <label className="block">
                        <span className="text-sm font-semibold text-gray-800">Mensaje de WhatsApp</span>
                        <div className="mt-2"><BotonesHuecosMensaje onInsert={messageInput.insertar} disabled={processing} /></div>
                        <textarea ref={messageInput.ref} value={data.message} onChange={(e) => setData('message', e.target.value)} rows={5} maxLength={1500} placeholder="Escribe el mensaje que recibirá la familia…" className="mt-2 w-full resize-y rounded-xl border-gray-300 text-sm leading-6 focus:border-red-500 focus:ring-red-200" />
                        <span className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-gray-500">
                            <span>Incluye los datos de la familia y el enlace al mapa.</span>
                            <span>{data.message.length}/1500</span>
                        </span>
                        {errors.message && <span className="mt-1 block text-xs text-red-600">{errors.message}</span>}
                    </label>

                    <div className="flex gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 text-sm leading-6 text-amber-950">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
                        <span>El modo se guarda apagado. Podrás revisarlo y activarlo cuando empiece el evento.</span>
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

function GroupDispatchModal({ show, mode, groups, onClose }) {
    const availableGroups = useMemo(() => groups.filter((group) => group.students?.length), [groups]);
    const [selectedGroupId, setSelectedGroupId] = useState('');
    const form = useForm({ group_id: '', students: [] });
    const selectedGroup = availableGroups.find((group) => String(group.id) === String(selectedGroupId));

    const loadGroup = (groupId) => {
        const group = availableGroups.find((item) => String(item.id) === String(groupId));
        setSelectedGroupId(String(groupId || ''));
        form.clearErrors();
        form.setData({
            group_id: group?.id || '',
            students: (group?.students || []).map((student) => {
                const modeStatus = student.mode_statuses?.[String(mode?.id)];
                return {
                    ...student,
                    status: student.attendance_status === 'absent_trip'
                        ? 'absent_trip'
                        : modeStatus === 'skipped_activity'
                            ? 'skipped_activity'
                            : 'participating',
                    permanent: student.attendance_status === 'absent_trip',
                    already_sent: ['queued', 'recorded', 'skipped'].includes(modeStatus),
                };
            }),
        });
    };

    useEffect(() => {
        if (!show || !mode) return;
        const firstGroup = availableGroups[0];
        loadGroup(firstGroup?.id || '');
    }, [show, mode?.id]);

    const updateStatus = (hijoId, status) => {
        form.setData('students', form.data.students.map((student) => (
            student.hijo_id === hijoId ? { ...student, status } : student
        )));
    };

    const counts = form.data.students.reduce((result, student) => {
        result[student.status] = (result[student.status] || 0) + 1;
        return result;
    }, {});

    const submit = async (event) => {
        event.preventDefault();
        if (!mode || !form.data.group_id || form.processing) return;

        const absentCount = form.data.students.filter((student) => student.status === 'absent_trip' && !student.permanent).length;
        if (absentCount > 0) {
            const confirmation = await showConfirm(
                'Marcar ausencia del viaje',
                `${absentCount} estudiante(s) quedarán bloqueados para todos los modos NFC de este viaje.`,
                'Sí, marcar ausencia',
            );
            if (!confirmation.isConfirmed) return;
        }

        form.transform((data) => ({
            group_id: data.group_id,
            students: data.students.map(({ hijo_id, status }) => ({ hijo_id, status })),
        })).post(route('nfc-modes.send-group', mode.id), {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="3xl">
            <form onSubmit={submit} className="overflow-hidden rounded-3xl bg-white">
                <div className="flex items-start justify-between border-b border-red-100 bg-gradient-to-r from-red-50 to-orange-50 px-5 py-5 sm:px-7">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[.14em] text-red-600">Envío por grupo</p>
                        <h2 className="mt-1 text-2xl font-bold text-gray-950">{mode?.name}</h2>
                        <p className="mt-1 text-sm text-gray-600">Revisa quién participa antes de enviar el aviso.</p>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-xl p-2 text-gray-500 hover:bg-white" aria-label="Cerrar"><X className="h-5 w-5" /></button>
                </div>

                <div className="space-y-5 px-5 py-6 sm:px-7">
                    <label className="block">
                        <span className="text-sm font-semibold text-gray-800">Grupo del viaje</span>
                        <select value={selectedGroupId} onChange={(event) => loadGroup(event.target.value)} className="mt-2 w-full rounded-xl border-gray-300 focus:border-red-500 focus:ring-red-200">
                            {availableGroups.length === 0 && <option value="">No hay grupos con estudiantes</option>}
                            {availableGroups.map((group) => <option key={group.id} value={group.id}>{group.name}{group.trip ? ` · ${group.trip}` : ''}</option>)}
                        </select>
                    </label>

                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-950">
                        <strong>No es necesario sacar al estudiante del grupo.</strong> Use “No participa en esta actividad” para omitirlo solo ahora. “No asistió al viaje” lo bloqueará en todos los modos NFC de este viaje.
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                        <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">Participan: {counts.participating || 0}</span>
                        <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-800">No participan aquí: {counts.skipped_activity || 0}</span>
                        <span className="rounded-full bg-gray-200 px-3 py-1.5 text-gray-700">Ausentes del viaje: {counts.absent_trip || 0}</span>
                    </div>

                    <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                        {form.data.students.map((student) => (
                            <div key={student.hijo_id} className={`grid gap-3 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_260px] sm:items-center ${student.status === 'absent_trip' ? 'border-gray-300 bg-gray-100' : student.status === 'skipped_activity' ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-white'}`}>
                                <div className="min-w-0">
                                    <p className="truncate font-semibold text-gray-950">{student.name}</p>
                                    <p className="text-xs text-gray-500">{student.subgroup ? `Subgrupo ${student.subgroup}` : 'Sin subgrupo'}{student.already_sent ? ' · Evento ya registrado' : ''}</p>
                                </div>
                                <select value={student.status} disabled={student.permanent || student.already_sent} onChange={(event) => updateStatus(student.hijo_id, event.target.value)} className="w-full rounded-lg border-gray-300 text-sm focus:border-red-500 focus:ring-red-200 disabled:cursor-not-allowed disabled:bg-gray-200">
                                    <option value="participating">Participa</option>
                                    <option value="skipped_activity">No participa en esta actividad</option>
                                    <option value="absent_trip">No asistió al viaje</option>
                                </select>
                            </div>
                        ))}
                        {selectedGroup && form.data.students.length === 0 && <p className="py-8 text-center text-sm text-gray-500">Este grupo no tiene estudiantes vinculados.</p>}
                    </div>
                    {(form.errors.group_id || form.errors.students) && <p className="text-sm font-medium text-red-600">{form.errors.group_id || form.errors.students}</p>}
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
                    <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-gray-300 bg-white px-5 font-semibold text-gray-700">Cancelar</button>
                    <button type="submit" disabled={form.processing || !form.data.group_id || !form.data.students.length} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-6 font-semibold text-white hover:bg-red-700 disabled:opacity-50"><Send className="h-4 w-4" />{form.processing ? 'Enviando…' : 'Enviar al grupo'}</button>
                </div>
            </form>
        </Modal>
    );
}

export default function GestionModos({ modes = [], recentScans = [], groups = [] }) {
    const { flash } = usePage().props;
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [orderedModes, setOrderedModes] = useState(modes);
    const [draggedModeId, setDraggedModeId] = useState(null);
    const [dispatchingMode, setDispatchingMode] = useState(null);
    const activeMode = useMemo(() => modes.find((mode) => mode.is_active), [modes]);

    useEffect(() => setOrderedModes(modes), [modes]);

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

    const persistOrder = (next) => {
        setOrderedModes(next);
        router.patch(route('nfc-modes.reorder'), { mode_ids: next.map((mode) => mode.id) }, {
            preserveScroll: true,
            onError: () => setOrderedModes(modes),
        });
    };

    const moveMode = (index, direction) => {
        const target = index + direction;
        if (target < 0 || target >= orderedModes.length) return;
        const next = [...orderedModes];
        [next[index], next[target]] = [next[target], next[index]];
        persistOrder(next);
    };

    const dropMode = (targetId) => {
        if (!draggedModeId || draggedModeId === targetId) return setDraggedModeId(null);
        const from = orderedModes.findIndex((mode) => mode.id === draggedModeId);
        const to = orderedModes.findIndex((mode) => mode.id === targetId);
        if (from < 0 || to < 0) return setDraggedModeId(null);
        const next = [...orderedModes];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        setDraggedModeId(null);
        persistOrder(next);
    };

    return (
        <AuthenticatedLayout header="Modos NFC">
            <Head title="Modos NFC" />
            <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-rose-50 via-orange-50/70 to-amber-50 py-7 sm:py-10">
                <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6 lg:px-8">
                    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8f252a] via-[#b9272d] to-[#d52e27] px-6 py-7 text-white shadow-xl shadow-red-900/15 sm:px-8 sm:py-9">
                        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full border border-white/20 bg-white/10" />
                        <div className="absolute -bottom-20 right-28 h-44 w-44 rounded-full bg-rose-200/10 blur-sm" />
                        <div className="absolute bottom-0 left-1/3 h-24 w-72 rounded-full bg-red-950/10 blur-2xl" />
                        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                            <div className="max-w-2xl">
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur"><Radio className="h-4 w-4" />Operación en tiempo real</div>
                                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mensajes automáticos al escanear</h1>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-red-50/90 sm:text-base">Activa un evento y cada pulsera de estudiante escaneada por un administrador enviará el mensaje preparado a su padre y contactos de emergencia.</p>
                            </div>
                            <button type="button" onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/60 bg-white px-5 text-sm font-bold text-[#9f252b] shadow-lg transition hover:-translate-y-0.5 hover:bg-red-50 hover:shadow-xl">
                                <Plus className="h-5 w-5" />Crear modo
                            </button>
                        </div>
                    </section>

                    <section className={`relative overflow-hidden rounded-2xl border p-5 shadow-md sm:p-6 ${activeMode ? COLOR_STYLES[activeMode.color].card : 'border-red-100 bg-white/90'}`}>
                        <div className={`absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b ${activeMode ? COLOR_STYLES[activeMode.color].accent : 'from-red-500 to-orange-400'}`} />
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
                        <section className="rounded-3xl border border-white/80 bg-white/55 p-4 shadow-sm backdrop-blur-sm sm:p-5">
                            <div className="mb-4 flex items-center justify-between">
                                <div><h2 className="text-xl font-bold text-gray-950">Modos guardados</h2><p className="mt-1 text-sm text-gray-500">Arrástrelos para definir el orden que verá el padre. Solo uno puede estar activo.</p></div>
                                <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-gray-600 shadow-sm ring-1 ring-gray-200">{modes.length}</span>
                            </div>
                            {modes.length ? (
                                <div className="grid gap-4 md:grid-cols-2">
                                    {orderedModes.map((mode, index) => {
                                        const meta = TYPE_META[mode.type] ?? TYPE_META.custom;
                                        const Icon = meta.icon;
                                        const styles = COLOR_STYLES[mode.color] ?? COLOR_STYLES.red;
                                        return (
                                            <article key={mode.id} draggable onDragStart={() => setDraggedModeId(mode.id)} onDragEnd={() => setDraggedModeId(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => dropMode(mode.id)} className={`relative flex min-h-[280px] flex-col overflow-hidden rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg ${draggedModeId === mode.id ? 'opacity-50 ring-2 ring-red-300' : ''} ${mode.is_active ? styles.card : 'border-gray-200 bg-white'}`}>
                                                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${styles.accent}`} />
                                                <div className="flex items-start justify-between gap-3">
                                                    <span className={`grid h-11 w-11 place-items-center rounded-xl ${styles.icon}`}><Icon className="h-5 w-5" /></span>
                                                    <div className="flex gap-1">
                                                        <span className="grid h-9 w-9 cursor-grab place-items-center rounded-lg text-gray-400" title="Arrastrar para ordenar"><GripVertical className="h-4 w-4" /></span>
                                                        <button type="button" disabled={index === 0} onClick={() => moveMode(index, -1)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Subir ${mode.name}`}><ChevronUp className="h-4 w-4" /></button>
                                                        <button type="button" disabled={index === orderedModes.length - 1} onClick={() => moveMode(index, 1)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Bajar ${mode.name}`}><ChevronDown className="h-4 w-4" /></button>
                                                        <button type="button" onClick={() => { setEditing(mode); setFormOpen(true); }} className={`rounded-lg border p-2 transition hover:-translate-y-0.5 ${styles.soft}`} aria-label={`Editar ${mode.name}`}><Edit3 className="h-4 w-4" /></button>
                                                        <button type="button" disabled={mode.is_active} onClick={() => removeMode(mode)} className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Eliminar ${mode.name}`}><Trash2 className="h-4 w-4" /></button>
                                                    </div>
                                                </div>
                                                <div className="mt-4 flex items-center gap-2"><h3 className="text-lg font-bold text-gray-950">{mode.name}</h3>{mode.is_active && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}>ACTIVO</span>}</div>
                                                <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-600">{mode.message}</p>
                                                <div className="mt-auto pt-5">
                                                    <div className="mb-3 flex items-center justify-between text-xs text-gray-500"><span>{meta.label}</span><span>{mode.scans_count} escaneos</span></div>
                                                     <button type="button" onClick={() => setDispatchingMode(mode)} className="mb-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 transition hover:bg-red-50">
                                                         <Users className="h-4 w-4" />Enviar por grupo
                                                     </button>
                                                    <button type="button" onClick={() => toggleMode(mode)} className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus:outline-none focus:ring-4 ${mode.is_active ? 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50' : `${styles.button} text-white`}`}>
                                                        <Power className="h-4 w-4" />{mode.is_active ? 'Desactivar' : 'Activar para todos'}
                                                    </button>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-red-200 bg-gradient-to-br from-white to-red-50/70 px-6 py-14 text-center"><span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-red-100 to-orange-100 text-red-500"><ScanLine className="h-8 w-8" /></span><h3 className="mt-4 font-bold text-gray-900">Aún no hay modos</h3><p className="mt-1 text-sm text-gray-500">Crea Entrada, Salida o cualquier evento operativo.</p></div>
                            )}
                        </section>

                        <aside className="self-start overflow-hidden rounded-2xl border border-orange-200 bg-white shadow-md">
                            <div className="flex items-center gap-3 bg-gradient-to-r from-red-50 via-orange-50 to-amber-50 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-red-500 to-orange-500 text-white shadow-md shadow-orange-200"><Activity className="h-5 w-5" /></span><div><h2 className="font-bold text-gray-950">Actividad reciente</h2><p className="text-xs text-gray-500">Últimos registros y envíos</p></div></div>
                            <div className="px-5 pb-5">
                            <div className="mt-5 space-y-1">
                                {recentScans.length ? recentScans.map((scan) => (
                                    <div key={scan.id} className="flex gap-3 rounded-xl border-b border-gray-100 px-2 py-3 transition hover:bg-orange-50/70 last:border-0">
                                        <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${scan.status === 'queued' ? 'bg-emerald-100 text-emerald-600' : scan.status === 'failed' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}><span className="h-2 w-2 rounded-full bg-current" /></span>
                                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-gray-900">{scan.student || 'Estudiante sin vincular'}</p><p className="mt-0.5 text-xs text-gray-500">{scan.mode} · {scan.scanner || 'Administrador'}</p>{scan.detail && <p className="mt-1 text-xs font-medium text-gray-600">{scan.detail}</p>}<p className="mt-1 flex items-center gap-1 text-[11px] text-gray-400"><Clock3 className="h-3 w-3" />{formatDate(scan.created_at)}</p></div>
                                        {scan.status === 'queued' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                                    </div>
                                )) : <p className="py-10 text-center text-sm text-gray-500">Los envíos aparecerán aquí.</p>}
                            </div>
                            <div className="mt-5 rounded-xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50 p-4"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><p className="text-xs leading-5 text-emerald-800">Una protección breve evita mensajes duplicados si la misma pulsera se abre varias veces seguidas.</p></div></div>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>
            <ModeForm show={formOpen} mode={editing} onClose={() => { setFormOpen(false); setEditing(null); }} />
            <GroupDispatchModal show={Boolean(dispatchingMode)} mode={dispatchingMode} groups={groups} onClose={() => setDispatchingMode(null)} />
        </AuthenticatedLayout>
    );
}
