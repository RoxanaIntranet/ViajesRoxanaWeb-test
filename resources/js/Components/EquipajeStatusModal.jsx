import { useEffect, useMemo, useState } from 'react';
import { DialogTitle } from '@headlessui/react';
import { Briefcase, Check, CircleAlert, Clock, Download, MapPin, RefreshCw, Satellite, ShieldCheck, X } from 'lucide-react';
import Modal from '@/Components/Modal';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import mapboxService from '@/services/mapboxService';
import { hasLocationCoords, readLastLocationResponse } from '@/utils/locationHelpers';
import { canExportDailyTracking, monitoringStatus, locationWithinTrip } from '@/utils/monitoringStatus';
import { relevantEnrollment } from '@/utils/tripPresentation';
import { TIPO_BODEGA } from '@/utils/tipoMaleta';

const STATUS_COPY = {
    pending: {
        title: 'Viaje por confirmar',
        description: 'La ubicación del grupo estará disponible cuando se confirmen las fechas del viaje.',
        map: 'El mapa aparecerá durante el viaje.',
    },
    before: {
        title: 'Antes del viaje',
        description: 'La ubicación del grupo estará disponible durante las fechas del viaje.',
        map: 'El mapa estará disponible cuando comience el viaje.',
    },
    active: {
        title: 'Viaje en curso',
        description: 'Se está mostrando la ubicación comunicada para el grupo.',
        map: '',
    },
    'no-signal': {
        title: 'Sin señal reciente',
        description: '',
        map: 'Todavía no hay coordenadas para mostrar en el mapa.',
    },
    finished: {
        title: 'Viaje finalizado',
        description: '',
        map: 'No hay una ubicación registrada para este viaje.',
    },
};

function locationTime(location) {
    if (!location?.timestamp) return null;
    const value = new Date(location.timestamp);
    if (Number.isNaN(value.getTime())) return null;
    return value.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
}

function groupGpsUrl(group) {
    if (group?.gps_activo === false) return '';
    const url = String(group?.url_mapa_gps || '').trim();
    return /^https?:\/\//i.test(url) ? url : '';
}

export default function EquipajeStatusModal({ show, onClose, selectedChild }) {
    const [now, setNow] = useState(() => new Date());
    const [location, setLocation] = useState(null);
    const [currentAddress, setCurrentAddress] = useState('');
    const [locationLoading, setLocationLoading] = useState(false);
    const [locationError, setLocationError] = useState(false);
    const [controls, setControls] = useState([]);
    const [controlsLoading, setControlsLoading] = useState(false);
    const [controlsError, setControlsError] = useState(false);
    const [currentGroup, setCurrentGroup] = useState(null);

    const group = currentGroup && selectedChild && currentGroup.childId === selectedChild.id
        ? currentGroup.group
        : relevantEnrollment(selectedChild?.inscripciones)?.grupo;
    const status = monitoringStatus(group, location, now);
    const copy = STATUS_COPY[status];
    const showMap = ['active', 'no-signal', 'finished'].includes(status) && locationWithinTrip(group, location);
    const canRefresh = status === 'active' || status === 'no-signal';
    const canExportTracking = canExportDailyTracking(group, now);
    const childName = selectedChild?.nombres || 'el estudiante';
    const bags = (selectedChild?.equipajes || []).filter((bag) => Number(bag.tip_maleta) === TIPO_BODEGA);
    const mapUrl = groupGpsUrl(group);
    const showingSharedMap = Boolean(mapUrl);
    const lastSeen = locationTime(location);
    const markers = useMemo(() => hasLocationCoords(location) ? [{
        latitude: location.latitude,
        longitude: location.longitude,
        title: 'Ubicación de la maleta',
        description: currentAddress,
        color: '#b4232a',
        icon: '📍',
    }] : [], [location, childName, currentAddress]);
    const lastCompletedControlIndex = controls.reduce(
        (lastIndex, point, index) => point.status !== 'pending' ? index : lastIndex,
        -1,
    );
    const nextControlIndex = controls.findIndex(
        (point, index) => point.tracking_status === 'next'
            || (!point.tracking_status && point.status === 'pending' && index > lastCompletedControlIndex),
    );

    const refreshLocation = async (signal) => {
        if (!selectedChild?.id) return;
        setLocationLoading(true);
        setLocationError(false);
        try {
            const response = await fetch(`/hijo-location/${selectedChild.id}/last`, {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
                signal,
            });
            const gps = await readLastLocationResponse(response);
            if (signal?.aborted) return;
            setLocation(gps.location);
            setNow(new Date());
            if (!gps.location) {
                setCurrentAddress('');
                return;
            }
            try {
                const address = await mapboxService.reverseGeocode(gps.location.longitude, gps.location.latitude);
                if (!signal?.aborted) setCurrentAddress(address.address || '');
            } catch {
                if (!signal?.aborted) setCurrentAddress('');
            }
        } catch (error) {
            if (error.name !== 'AbortError') setLocationError(true);
        } finally {
            if (!signal?.aborted) setLocationLoading(false);
        }
    };

    useEffect(() => {
        if (!show || !selectedChild?.id || bags.length === 0) return undefined;
        const controller = new AbortController();
        setLocation(null);
        setCurrentAddress('');
        setControls([]);

        const refreshControls = async () => {
            setControlsLoading(true);
            try {
                const groupQuery = group?.id ? `&grupo_id=${group.id}` : '';
                const response = await fetch(`/hijo-location/${selectedChild.id}/checkpoints?visibility=luggage${groupQuery}`, {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error('No se pudo consultar el seguimiento');
                const points = await response.json();
                if (!controller.signal.aborted) {
                    if (points.group) setCurrentGroup({ childId: selectedChild.id, group: points.group });
                    setControls(points.checkpoints || []);
                    setControlsError(false);
                }
            } catch (error) {
                if (error.name !== 'AbortError') setControlsError(true);
            } finally {
                if (!controller.signal.aborted) setControlsLoading(false);
            }
        };

        refreshControls();
        refreshLocation(controller.signal);
        // La consulta inicial sigue siendo inmediata; después se refresca cada
        // 15 minutos para no hacer solicitudes constantes mientras el padre
        // mantiene abierto el estado del equipaje.
        const controlsTimer = window.setInterval(refreshControls, 15 * 60_000);
        const locationTimer = window.setInterval(() => refreshLocation(controller.signal), 15 * 60_000);
        return () => {
            controller.abort();
            window.clearInterval(controlsTimer);
            window.clearInterval(locationTimer);
        };
    }, [show, selectedChild?.id, group?.id, bags.length]);

    useEffect(() => {
        if (!show) return undefined;
        setNow(new Date());
        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, [show]);

    if (!show) return null;

    return <Modal show={show} onClose={onClose} maxWidth="xl">
        <div className="max-h-[90vh] overflow-y-auto bg-[#fff1f2] p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
                <DialogTitle className="text-lg font-bold text-gray-950">Seguimiento del equipaje</DialogTitle>
                <button type="button" onClick={onClose} aria-label="Cerrar seguimiento del equipaje" className="grid h-11 w-11 place-items-center rounded-xl text-brand hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><X size={22} /></button>
            </div>

            {bags.length === 0 && <section className="mt-4 rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-red-50 text-brand"><Briefcase size={24} aria-hidden="true" /></span>
                    <p className="pt-2 text-gray-700">No hay una maleta de bodega registrada. El seguimiento es solo para equipaje de bodega.</p>
                </div>
            </section>}

            {bags.length > 0 && <section className="mt-3 rounded-2xl border border-red-100 bg-white p-4 sm:p-6" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-red-50 text-brand"><MapPin size={25} aria-hidden="true" /></span>
                        <div className="min-w-0">
                            <h3 className="font-bold text-gray-950">Ubicación de la maleta</h3>
                            <p className="mt-0.5 text-sm text-gray-600">{copy.title}</p>
                        </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${showingSharedMap || showMap ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                        <span className={`h-2 w-2 rounded-full ${showingSharedMap || showMap ? 'bg-green-600' : 'bg-gray-400'} ${status === 'active' ? 'motion-safe:animate-pulse' : ''}`} aria-hidden="true" />
                        <Satellite size={14} aria-hidden="true" />
                        {showingSharedMap ? 'Mapa GPS' : status === 'active' ? 'GPS activo' : showMap ? 'GPS registrado' : 'GPS en espera'}
                    </span>
                </div>

                {status !== 'active' && copy.description && <p className="mt-3 text-sm text-gray-600">{copy.description}</p>}
                <div className="mt-5 overflow-hidden rounded-2xl border border-red-100 bg-[#faf8f8] shadow-sm">
                    {showingSharedMap ? <iframe title="Mapa GPS del equipaje" src={mapUrl} className="h-80 w-full bg-white sm:h-[28rem]" /> : showMap ? <div className="h-60 w-full sm:h-72">
                        <ErrorBoundary><InteractiveMap latitude={location.latitude} longitude={location.longitude} zoom={15} height="100%" markers={markers} showControls className="!h-full w-full" /></ErrorBoundary>
                    </div> : <div className="flex min-h-56 flex-col items-center justify-center px-5 py-8 text-center">
                        <MapPin size={34} className="text-brand" aria-hidden="true" />
                        <strong className="mt-2 text-gray-800">Área del mapa</strong>
                        <p className="mt-1 text-sm text-gray-600">{locationLoading && canRefresh ? 'Consultando la ubicación…' : copy.map}</p>
                    </div>}
                </div>

                {showMap && <div className="mt-3 flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm text-gray-700">
                    <MapPin size={19} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                    <div><strong className="text-gray-900">{status === 'active' ? 'Última ubicación' : 'Última ubicación registrada'}</strong>
                        {currentAddress && <p className="mt-1">{currentAddress}</p>}
                        {lastSeen && <p className="mt-1 text-gray-600">Actualizada: {lastSeen}</p>}
                    </div>
                </div>}

                {locationError && <p role="status" className="mt-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">No se pudo actualizar el GPS. Inténtalo nuevamente.</p>}
                {canRefresh && !showingSharedMap && <div className="mt-4 flex justify-center"><button type="button" onClick={() => refreshLocation()} disabled={locationLoading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50 disabled:opacity-60">
                    <RefreshCw size={18} className={locationLoading ? 'animate-spin' : ''} aria-hidden="true" />
                    {locationLoading ? 'Actualizando…' : 'Actualizar ubicación'}
                </button></div>}
            </section>}

            {bags.length > 0 && <section className="mt-3 rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3"><h3 className="text-base font-bold text-gray-950">Recorrido de mi maleta</h3><span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-800">{controls.length} controles</span></div>
                <p role="status" className="mt-3 text-sm text-gray-600">{controlsError ? 'No se pudo consultar el seguimiento. Se volverá a intentar en hasta 15 minutos.' : !controls.length ? (controlsLoading ? 'Consultando puntos de control…' : 'Todavía no hay puntos de control registrados.') : ''}</p>
                <ol className="mt-5">{controls.map((item, index) => {
                    const isCompleted = item.tracking_status === 'completed' || (!item.tracking_status && item.status !== 'pending');
                    const isNext = item.tracking_status === 'next' || (!item.tracking_status && index === nextControlIndex);
                    const isMissed = item.tracking_status === 'missed' || (!item.tracking_status && item.status === 'pending' && index < lastCompletedControlIndex);
                    const statusLabel = isCompleted ? 'Realizado' : isMissed ? 'Sin registro a tiempo' : isNext ? 'Siguiente evento' : 'Próximo';
                    return <li key={item.id || `${index}-${item.description}`} className={`relative flex gap-3 rounded-xl px-2 py-3 ${isNext ? 'border border-red-200 bg-red-50 shadow-sm' : isMissed ? 'bg-amber-50/70' : ''}`}>
                        {index < controls.length - 1 && <span className={`absolute bottom-0 left-[23px] top-11 w-0.5 ${isCompleted ? 'bg-green-200' : isMissed ? 'bg-amber-200' : 'bg-red-100'}`} aria-hidden="true" />}
                        <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${isCompleted ? 'bg-green-600 text-white' : isMissed ? 'bg-amber-100 text-amber-700' : isNext ? 'bg-brand text-white ring-4 ring-red-100' : 'bg-gray-100 text-gray-500'}`} aria-hidden="true">{isCompleted ? <Check size={17} /> : isMissed ? <CircleAlert size={17} /> : <Clock size={17} />}</span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2"><p className={`break-words text-base ${isNext ? 'font-bold text-gray-950' : 'font-medium text-gray-800'}`}>{item.description}</p><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isCompleted ? 'bg-green-50 text-green-800' : isMissed ? 'bg-amber-100 text-amber-800' : isNext ? 'bg-red-100 text-brand' : 'bg-gray-100 text-gray-600'}`}>{statusLabel}</span></div>
                            {item.timestamp ? <time dateTime={item.timestamp} className="mt-1 block text-sm text-gray-600">{new Date(item.timestamp).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time> : <p className={`mt-1 text-sm ${isMissed ? 'text-amber-800' : 'text-gray-600'}`}>{isMissed ? 'Se avanzó al siguiente evento sin registrar este escaneo.' : 'Pendiente de escaneo'}</p>}
                            {item.verified_by && <p className="mt-2 flex items-center gap-1.5 text-sm text-green-800"><ShieldCheck size={16} className="shrink-0" aria-hidden="true" />Verificado por: {item.verified_by}</p>}
                            <span className={`mt-1 inline-block text-xs font-semibold ${isCompleted ? 'text-green-700' : isMissed ? 'text-amber-700' : isNext ? 'text-brand' : 'text-gray-500'}`}>Evento {index + 1} de {controls.length}</span>
                        </div>
                    </li>;
                })}</ol>
                {canExportTracking ? <a href={route('equipaje.seguimiento-pdf', { hijo: selectedChild.id })} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={20} aria-hidden="true" />Exportar seguimiento a PDF</a>
                    : <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">El reporte estará disponible al terminar el primer día del viaje. Después se actualiza con el recorrido acumulado de cada día y queda disponible al finalizar el viaje.</p>}
            </section>}
        </div>
    </Modal>;
}
