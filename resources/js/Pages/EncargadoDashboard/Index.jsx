import React, { useState, useEffect } from 'react';
import { Head, router, usePoll } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import EncargadoLogistics from './EncargadoLogisticsV3';

const estados = { viajo: 'Viajó', no_viajo: 'No viajó', asistio: 'Asistió', no_asistio: 'No asistió', retirado: 'Retirado del subgrupo', observacion: 'Observación' };

function EmptyState({ title, text, button, onClick }) {
    return (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center">
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
            <p className="mt-2 text-sm text-gray-500">{text}</p>
            <button type="button" onClick={onClick} className="mt-4 min-h-12 w-full rounded-xl border border-gray-300 px-4 text-sm font-bold text-[#b9272d]">
                {button}
            </button>
        </div>
    );
}

function draftKey(alumno) {
    return `${alumno.tipo}-${alumno.id}`;
}

function LegacyIndex({ subgrupos, actualizado }) {
    const [tab, setTab] = useState('trip');
    const [subgrupoId, setSubgrupoId] = useState(subgrupos?.[0]?.id ?? null);
    const [activityId, setActivityId] = useState('');
    const [query, setQuery] = useState('');
    const [tripDrafts, setTripDrafts] = useState({});
    const [activityDrafts, setActivityDrafts] = useState({});
    const [reviewOpen, setReviewOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveProgress, setSaveProgress] = useState('');
    const [saveError, setSaveError] = useState('');
    const [success, setSuccess] = useState(null);
    const [connectionError, setConnectionError] = useState(false);
    const [tripHidden, setTripHidden] = useState(() => {
        try { return localStorage.getItem('encargado_trip_hidden') === '1'; } catch (e) { return false; }
    });

    useEffect(() => {
        const style = document.createElement('style');
        style.textContent = '[data-whatsapp-float]{display:none !important;}';
        document.head.appendChild(style);
        return () => style.remove();
    }, []);

    useEffect(() => {
        try { localStorage.setItem('encargado_trip_hidden', tripHidden ? '1' : '0'); } catch (e) {}
    }, [tripHidden]);

    useEffect(() => {
        if (tripHidden && tab === 'trip') setTab('activities');
    }, [tripHidden, tab]);

    const drafts = tab === 'trip' ? tripDrafts : activityDrafts;
    const setDrafts = tab === 'trip' ? setTripDrafts : setActivityDrafts;

    const subgrupo = subgrupos?.find((item) => item.id === subgrupoId) || subgrupos?.[0] || null;
    const alumnos = subgrupo?.alumnos || [];
    const activityAlumnos = alumnos.filter((alumno) => alumno.viaje !== 'no_viajo');
    const actividades = subgrupo?.actividades || [];
    const selectedActivity = actividades.find((item) => String(item.id) === String(activityId)) || actividades[0] || null;

    useEffect(() => {
        if (subgrupos?.length && !subgrupos.some((item) => item.id === subgrupoId)) {
            setSubgrupoId(subgrupos[0].id);
        }
    }, [subgrupos, subgrupoId]);

    useEffect(() => {
        if (actividades.length && !actividades.some((item) => String(item.id) === String(activityId))) {
            setActivityId(String(actividades[0].id));
        }
        if (!actividades.length) {
            setActivityId('');
        }
    }, [subgrupo, activityId, actividades]);

    useEffect(() => {
        setTripDrafts({});
        setActivityDrafts({});
        setReviewOpen(false);
        setSuccess(null);
    }, [tab, subgrupoId, activityId]);

    useEffect(() => {
        const update = () => setConnectionError(!navigator.onLine);
        update();
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        return () => {
            window.removeEventListener('online', update);
            window.removeEventListener('offline', update);
        };
    }, []);

    usePoll(10000, { only: ['subgrupos', 'actualizado'] }, {
        onError: () => setConnectionError(true),
        onSuccess: () => setConnectionError(false),
    });

    function activityStatus(alumno, actId) {
        if (!actId) return 'pendiente';
        const registro = (alumno.asistencias || []).find((item) => String(item.actividad_id) === String(actId));
        return registro?.estado || 'pendiente';
    }

    function refresh() {
        router.reload({ only: ['subgrupos', 'actualizado'] });
    }

    function choose(alumno, status) {
        if (tab === 'activities' && alumno.viaje === 'no_viajo') return;
        const key = draftKey(alumno);
        const current = tab === 'trip' ? alumno.viaje : activityStatus(alumno, activityId);
        setDrafts((prev) => {
            const next = { ...prev };
            if (status === current) {
                delete next[key];
            } else {
                next[key] = status;
            }
            return next;
        });
    }

    function markAllPending() {
        const positive = tab === 'trip' ? 'viajo' : 'asistio';
        setDrafts((prev) => {
            const next = { ...prev };
            alumnos.forEach((alumno) => {
                if (tab === 'activities' && alumno.viaje === 'no_viajo') return;
                const current = tab === 'trip' ? alumno.viaje : activityStatus(alumno, activityId);
                if (!current || current === 'pendiente') {
                    next[draftKey(alumno)] = positive;
                }
            });
            return next;
        });
    }

    function postRegistro(subgrupoActual, payload) {
        return new Promise((resolve, reject) => {
            router.post(route('encargado.registros.store', subgrupoActual.id), payload, {
                preserveScroll: true,
                onSuccess: () => resolve(),
                onError: (errors) => reject(errors || {}),
            });
        });
    }

    async function saveDrafts() {
        const entries = Object.entries(drafts);
        if (saving || entries.length === 0) return;
        setSaving(true);
        setSaveError('');
        let done = 0;
        try {
            for (const [key, status] of entries) {
                setSaveProgress(`Guardando ${done + 1} de ${entries.length}…`);
                const [tipo, id] = key.split('-', 2);
                await postRegistro(subgrupo, {
                    tipo,
                    alumno_id: Number(id),
                    estado: status,
                    actividad_id: tab === 'activities' ? selectedActivity?.id : null,
                    observacion: status === 'no_viajo' || status === 'no_asistio' ? 'Sin observación' : null,
                });
                done++;
            }
            if (tab === 'trip') setTripDrafts({}); else setActivityDrafts({});
            setReviewOpen(false);
            setSuccess({ count: done, time: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) });
            setTimeout(() => setSuccess(null), 6000);
        } catch (error) {
            setSaveError('No se pudo guardar. Revisa tu conexión y vuelve a intentarlo. No se guardó ningún cambio después del error.');
        } finally {
            setSaving(false);
            setSaveProgress('');
        }
    }

    const positiveStatus = tab === 'trip' ? 'viajo' : 'asistio';
    const negativeStatus = tab === 'trip' ? 'no_viajo' : 'no_asistio';
    const positiveLabel = tab === 'trip' ? 'Viajó' : 'Asistió';
    const negativeLabel = tab === 'trip' ? 'No viajó' : 'No asistió';

    const reviewItems = Object.entries(drafts).map(([key, status]) => {
        const [tipo, id] = key.split('-', 2);
        const alumno = alumnos.find((item) => item.tipo === tipo && String(item.id) === String(id));
        return alumno ? { key, status, nombre: alumno.nombre } : null;
    }).filter(Boolean);

    const baseAlumnos = tab === 'trip' ? alumnos : activityAlumnos;
    const visibleAlumnos = baseAlumnos.filter((alumno) => alumno.nombre.toLowerCase().includes(query.toLowerCase()));
    const registeredCount = tab === 'trip'
        ? alumnos.filter((alumno) => Boolean(alumno.viaje)).length
        : activityAlumnos.filter((alumno) => activityStatus(alumno, activityId) !== 'pendiente').length;
    const pendingCount = baseAlumnos.length - registeredCount;
    const viajaronCount = alumnos.filter((alumno) => alumno.viaje === 'viajo').length;
    const noViajaronCount = alumnos.filter((alumno) => alumno.viaje === 'no_viajo').length;
    const asistieronCount = activityAlumnos.filter((alumno) => activityStatus(alumno, activityId) === 'asistio').length;
    const noAsistieronCount = activityAlumnos.filter((alumno) => activityStatus(alumno, activityId) === 'no_asistio').length;

    function tripPill(status, draft) {
        if (draft) return 'bg-amber-50 text-amber-700 border-amber-200';
        if (status === 'viajo') return 'bg-green-50 text-green-700 border-green-200';
        if (status === 'no_viajo') return 'bg-gray-100 text-gray-700 border-gray-200';
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }

    function tripStatusText(alumno, draft) {
        if (draft) return 'Sin guardar';
        if (alumno.viaje === 'viajo') return 'Viajó';
        if (alumno.viaje === 'no_viajo') return 'No viajó';
        return 'Pendiente';
    }

    function activityPill(status, draft) {
        if (draft) return 'bg-amber-50 text-amber-700 border-amber-200';
        if (status === 'asistio') return 'bg-green-50 text-green-700 border-green-200';
        if (status === 'no_asistio') return 'bg-gray-100 text-gray-700 border-gray-200';
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }

    function activityStatusText(status, draft) {
        if (draft) return 'Sin guardar';
        if (status === 'asistio') return 'Asistió';
        if (status === 'no_asistio') return 'No asistió';
        return 'Pendiente';
    }

    return (
        <AuthenticatedLayout header={
            <div className="flex items-center justify-between gap-3">
                <h1 className="text-xl font-bold text-[#b9272d]">Control de estudiantes</h1>
                <button type="button" onClick={() => setTripHidden((value) => !value)} aria-label={tripHidden ? 'Mostrar asistencia del viaje' : 'Ocultar asistencia del viaje'} className="flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-gray-200 text-[#b9272d]">
                    {tripHidden ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                    )}
                </button>
            </div>
        }>
            <Head title="Control de estudiantes" />
            <main className={`mx-auto w-full max-w-2xl px-4 py-4 sm:px-6 ${Object.keys(drafts).length > 0 ? 'pb-28' : ''}`}>


                {connectionError && (
                    <div className="mb-3 flex items-start gap-2 rounded-xl bg-gray-800 p-3 text-sm text-white">
                        <span className="mt-0.5 h-2 w-2 rounded-full bg-amber-400" />
                        <div>
                            <p className="font-bold">Sin conexión</p>
                            <p className="text-xs text-gray-200">No se pueden guardar cambios. Tus selecciones siguen en esta pantalla.</p>
                        </div>
                    </div>
                )}

                {subgrupos?.length > 1 && (
                    <div className="mb-3 flex items-end gap-3">
                        <label className="block flex-1">
                            <span className="mb-1 block text-sm font-bold text-gray-700">Bus o subgrupo</span>
                            <select value={subgrupoId ?? ''} onChange={(event) => setSubgrupoId(Number(event.target.value))} className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base">
                                {subgrupos.map((item) => (
                                    <option key={item.id} value={item.id}>{item.nombre} · {item.grupo}</option>
                                ))}
                            </select>
                        </label>
                        {pendingCount > 0 && (
                            <button type="button" onClick={markAllPending} aria-label={tab === 'trip' ? 'Marcar todos los pendientes como viajaron' : 'Marcar todos los pendientes como asistieron'} title={tab === 'trip' ? 'Marcar todos los pendientes como viajaron' : 'Marcar todos los pendientes como asistieron'} className="mb-0 flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-[#b9272d] bg-white text-[#b9272d]">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
                                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                    <circle cx="8.5" cy="7" r="4" />
                                    <path d="m17 11 2 2 4-4" />
                                </svg>
                            </button>
                        )}
                    </div>
                )}

                {subgrupos?.length === 1 && subgrupo && (
                    <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
                        <div>
                            <p className="text-sm font-bold text-gray-900">{subgrupo.nombre} · {subgrupo.grupo}</p>
                            <p className="text-xs text-gray-500">{subgrupo.tc?.name ? `TC ${subgrupo.tc.name}` : 'Sin TC asignado'}</p>
                        </div>
                        {pendingCount > 0 && (
                            <button type="button" onClick={markAllPending} aria-label={tab === 'trip' ? 'Marcar todos los pendientes como viajaron' : 'Marcar todos los pendientes como asistieron'} title={tab === 'trip' ? 'Marcar todos los pendientes como viajaron' : 'Marcar todos los pendientes como asistieron'} className="flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-[#b9272d] bg-white text-[#b9272d]">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6" aria-hidden="true">
                                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                    <circle cx="8.5" cy="7" r="4" />
                                    <path d="m17 11 2 2 4-4" />
                                </svg>
                            </button>
                        )}
                    </div>
                )}

                {!tripHidden && (
                    <div className="mb-4 grid grid-cols-2 overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <button type="button" onClick={() => setTab('trip')} className={`min-h-12 text-sm font-bold ${tab === 'trip' ? 'bg-[#b9272d] text-white' : 'text-gray-600'}`}>
                            Viaje
                        </button>
                        <button type="button" onClick={() => setTab('activities')} className={`min-h-12 text-sm font-bold ${tab === 'activities' ? 'bg-[#b9272d] text-white' : 'text-gray-600'}`}>
                            Actividades
                        </button>
                    </div>
                )}

                {success && (
                    <div className="mb-3 rounded-xl border border-green-200 bg-green-50 p-4">
                        <p className="font-bold text-green-800">Asistencia guardada</p>
                        <p className="text-sm text-green-700">{success.count} registro{success.count === 1 ? '' : 's'} guardado{success.count === 1 ? '' : 's'} a las {success.time}. Ya no se pueden editar desde tu cuenta.</p>
                    </div>
                )}

                {tab === 'trip' && (
                    <>
                        <section className="mb-3 rounded-2xl border border-gray-200 bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <p className="text-lg font-bold text-gray-900">{registeredCount} de {alumnos.length} registrados</p>
                                    <p className="text-sm text-gray-500">{pendingCount} pendientes</p>
                                </div>
                                <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">{pendingCount} pendientes</span>
                            </div>
                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                                <div className="h-full bg-green-600" style={{ width: `${alumnos.length ? (registeredCount / alumnos.length) * 100 : 0}%` }} />
                            </div>
                            <p className="mt-2 text-sm text-gray-500">Viajaron {viajaronCount} · No viajaron {noViajaronCount}</p>
                        </section>



                        <div className="mb-3">
                            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar alumno por nombre" className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base" aria-label="Buscar alumno por nombre" />
                        </div>

                        {alumnos.length === 0 ? (
                            <EmptyState title="No tienes alumnos asignados" text="Administración debe asignar alumnos a tu bus. Si crees que es un error, contacta a la agencia." button="Contactar a la agencia" />
                        ) : visibleAlumnos.length === 0 ? (
                            <EmptyState title="No encontramos ese nombre" text="Revisa cómo se escribe o borra la búsqueda." button="Borrar búsqueda" onClick={() => setQuery('')} />
                        ) : (
                            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                                {visibleAlumnos.map((alumno) => {
                                    const key = draftKey(alumno);
                                    const draft = tripDrafts[key];
                                    const selectedViajo = draft === 'viajo' || (!draft && alumno.viaje === 'viajo');
                                    const selectedNo = draft === 'no_viajo' || (!draft && alumno.viaje === 'no_viajo');
                                    return (
                                        <div key={key} className="border-b border-gray-100 p-4 last:border-b-0">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className="text-base font-bold text-gray-900">{alumno.nombre}</p>
                                                    {draft ? <p className="mt-1 text-sm text-amber-700">Se guardará al confirmar</p> : alumno.viaje ? <p className="mt-1 text-sm text-gray-500">Registrado</p> : null}
                                                </div>
                                                <span className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-bold ${tripPill(alumno.viaje, Boolean(draft))}`}>
                                                    {tripStatusText(alumno, draft)}
                                                </span>
                                            </div>
                                            <div className="mt-3 grid grid-cols-2 gap-2">
                                                <button type="button" onClick={() => choose(alumno, 'viajo')} className={`min-h-12 rounded-xl border text-sm font-bold ${selectedViajo ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                                    ✓ Viajó
                                                </button>
                                                <button type="button" onClick={() => choose(alumno, 'no_viajo')} className={`min-h-12 rounded-xl border text-sm font-bold ${selectedNo ? 'border-gray-700 bg-gray-700 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                                    − No viajó
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {tab === 'activities' && (
                    <>
                        {actividades.length === 0 ? (
                            <EmptyState title="No hay actividades disponibles" text="Administración todavía no habilitó actividades para este viaje. Cuando lo haga, aparecerán aquí." button="Volver a Viaje" onClick={() => setTab('trip')} />
                        ) : (
                            <>
                                <label className="mb-3 block">
                                    <span className="mb-1 block text-sm font-bold text-gray-700">Actividad</span>
                                    <select value={activityId} onChange={(event) => setActivityId(event.target.value)} className="min-h-14 w-full rounded-xl border border-gray-300 px-4 text-base">
                                        {actividades.map((actividad) => (
                                            <option key={actividad.id} value={actividad.id}>{actividad.titulo} · {actividad.fecha}</option>
                                        ))}
                                    </select>
                                </label>



                                <section className="mb-3 rounded-2xl border border-gray-200 bg-white p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-lg font-bold text-gray-900">{registeredCount} de {alumnos.length} registrados</p>
                                            <p className="text-sm text-gray-500">{pendingCount} pendientes</p>
                                        </div>
                                        <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">{pendingCount} pendientes</span>
                                    </div>
                                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                                        <div className="h-full bg-green-600" style={{ width: `${alumnos.length ? (registeredCount / alumnos.length) * 100 : 0}%` }} />
                                    </div>
                                    <p className="mt-2 text-sm text-gray-500">Asistieron {asistieronCount} · No asistieron {noAsistieronCount}</p>
                                </section>



                                <div className="mb-3">
                                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar alumno por nombre" className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base" aria-label="Buscar alumno por nombre" />
                                </div>

                                {activityAlumnos.length === 0 ? (
                                    <EmptyState title="No hay alumnos disponibles" text="No hay alumnos que viajaron para registrar en esta actividad." button={tripHidden ? 'Mostrar viaje' : 'Volver a Viaje'} onClick={() => { if (tripHidden) setTripHidden(false); else setTab('trip'); }} />
                                ) : visibleAlumnos.length === 0 ? (
                                    <EmptyState title="No encontramos ese nombre" text="Revisa cómo se escribe o borra la búsqueda." button="Borrar búsqueda" onClick={() => setQuery('')} />
                                ) : (
                                    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                                        {visibleAlumnos.map((alumno) => {
                                            const status = activityStatus(alumno, activityId);
                                            const key = draftKey(alumno);
                                            const draft = activityDrafts[key];
                                            const noViajo = alumno.viaje === 'no_viajo';
                                            const selectedAsistio = draft === 'asistio' || (!draft && status === 'asistio');
                                            const selectedNo = draft === 'no_asistio' || (!draft && status === 'no_asistio');
                                            return (
                                                <div key={key} className="border-b border-gray-100 p-4 last:border-b-0">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <p className="text-base font-bold text-gray-900">{alumno.nombre}</p>
                                                            {noViajo ? <p className="mt-1 text-sm text-gray-500">No viajó en el viaje</p> : draft ? <p className="mt-1 text-sm text-amber-700">Se guardará al confirmar</p> : status !== 'pendiente' ? <p className="mt-1 text-sm text-gray-500">Registrado</p> : null}
                                                        </div>
                                                        <span className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-bold ${noViajo ? 'bg-gray-100 text-gray-700 border-gray-200' : activityPill(status, Boolean(draft))}`}>
                                                            {noViajo ? 'No viajó' : activityStatusText(status, draft)}
                                                        </span>
                                                    </div>
                                                    <div className="mt-3 grid grid-cols-2 gap-2">
                                                        <button type="button" disabled={noViajo} onClick={() => choose(alumno, 'asistio')} className={`min-h-12 rounded-xl border text-sm font-bold ${noViajo ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400' : selectedAsistio ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                                            ✓ Asistió
                                                        </button>
                                                        <button type="button" disabled={noViajo} onClick={() => choose(alumno, 'no_asistio')} className={`min-h-12 rounded-xl border text-sm font-bold ${noViajo ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400' : selectedNo ? 'border-gray-700 bg-gray-700 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                                            − No asistió
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}

                {(Object.keys(drafts).length > 0) && (
                    <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white px-4 py-3">
                        <div className="mx-auto flex max-w-2xl items-center gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-gray-900">{Object.keys(drafts).length} cambio{Object.keys(drafts).length === 1 ? '' : 's'} sin guardar</p>
                                <p className="text-xs text-gray-500">Se guardarán al confirmar</p>
                            </div>
                            <button type="button" onClick={() => setReviewOpen(true)} className="min-h-12 rounded-xl bg-[#b9272d] px-4 text-sm font-bold text-white">
                                Revisar y confirmar
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {reviewOpen && (
                <div className="fixed inset-0 z-50 flex items-end bg-black/40 p-0 sm:items-center sm:p-4">
                    <div className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:rounded-2xl">
                        <div className="shrink-0 p-4 pb-2">
                            <div className="mb-2 flex items-center justify-between gap-3">
                                <h2 className="text-xl font-bold text-gray-900">Revisar registro</h2>
                                <button type="button" onClick={() => !saving && setReviewOpen(false)} className="min-h-10 rounded-lg px-3 text-sm font-bold text-[#b9272d]">
                                    Volver
                                </button>
                            </div>
                            <p className="mb-2 text-sm text-gray-500">
                                {tab === 'trip' ? `Viaje · ${subgrupo?.nombre}` : `${selectedActivity?.titulo} · ${subgrupo?.nombre}`}
                            </p>
                            <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                                Al confirmar, se guardarán estos registros. Si un alumno ya tenía registro, se agregará uno nuevo y se conservará el anterior.
                            </div>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto px-4">
                            {reviewItems.map((item) => (
                                <div key={item.key} className="border-b border-gray-100 py-3 last:border-b-0">
                                    <p className="font-bold text-gray-900">{item.nombre}</p>
                                    <div className="mt-2 grid grid-cols-2 gap-2">
                                        <button type="button" onClick={() => {
                                            const next = { ...drafts };
                                            if (positiveStatus === (tab === 'trip' ? alumnos.find((a) => draftKey(a) === item.key)?.viaje : activityStatus(alumnos.find((a) => draftKey(a) === item.key), activityId))) {
                                                delete next[item.key];
                                            } else {
                                                next[item.key] = positiveStatus;
                                            }
                                            setDrafts(next);
                                        }} className={`min-h-11 rounded-xl border text-sm font-bold ${item.status === positiveStatus ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                            ✓ {positiveLabel}
                                        </button>
                                        <button type="button" onClick={() => {
                                            const next = { ...drafts };
                                            const alumno = alumnos.find((a) => draftKey(a) === item.key);
                                            const current = tab === 'trip' ? alumno?.viaje : activityStatus(alumno, activityId);
                                            if (negativeStatus === current) {
                                                delete next[item.key];
                                            } else {
                                                next[item.key] = negativeStatus;
                                            }
                                            setDrafts(next);
                                        }} className={`min-h-11 rounded-xl border text-sm font-bold ${item.status === negativeStatus ? 'border-gray-700 bg-gray-700 text-white' : 'border-gray-300 bg-white text-gray-900'}`}>
                                            − {negativeLabel}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="shrink-0 border-t border-gray-200 p-4">
                            {saveError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{saveError}</p>}
                            <button type="button" onClick={saveDrafts} disabled={saving || reviewItems.length === 0} className="min-h-12 w-full rounded-xl bg-[#b9272d] text-sm font-bold text-white disabled:opacity-50">
                                {saving ? (saveProgress || 'Guardando…') : `Confirmar y guardar ${reviewItems.length} registro${reviewItems.length === 1 ? '' : 's'}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}

export default function Index(props) {
    return <EncargadoLogistics {...props} />;
}
