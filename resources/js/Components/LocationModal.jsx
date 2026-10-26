import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, CircleAlert, Clock, Download, MapPin, RefreshCw, Satellite, ShieldCheck, X } from 'lucide-react';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import mapboxService from '@/services/mapboxService';
import { hasLocationCoords, readLastLocationResponse } from '@/utils/locationHelpers';
import { canExportDailyTracking, locationWithinTrip, monitoringStatus } from '@/utils/monitoringStatus';
import { relevantEnrollment, tripDateRange } from '@/utils/tripPresentation';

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

function sharingMapUrl(child, group) {
  const entries = child?.inscripciones || [];
  const match = group?.id
    ? entries.find((entry) => Number(entry.grupo_id || entry.grupo?.id) === Number(group.id))
    : null;
  const url = String((match || relevantEnrollment(entries))?.subgrupo?.url_mapa || '').trim();
  // Solo enlaces http(s) guardados en el subgrupo, como el mapa compartido de GPSWOX.
  return /^https?:\/\//i.test(url) ? url : '';
}

function luggageMapUrl(group) {
  const url = String(group?.url_mapa_equipaje || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
}

function locationTime(location, fallback) {
  const value = location?.timestamp ? new Date(location.timestamp) : fallback;
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return null;
  return value.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function LocationModal({
  isOpen,
  onClose,
  selectedChild,
  lastLocation,
  setLastLocation,
  currentAddress,
  setCurrentAddress,
  lastUpdate,
  setLastUpdate,
  locationLoading,
  setLocationLoading,
  setLocationError,
}) {
  const [now, setNow] = useState(() => new Date());
  const [checkpoints, setCheckpoints] = useState([]);
  const [checkpointLoading, setCheckpointLoading] = useState(false);
  const [checkpointError, setCheckpointError] = useState(false);
  const [currentGroup, setCurrentGroup] = useState(null);
  const [showFullRoute, setShowFullRoute] = useState(false);
  const group = currentGroup && selectedChild && currentGroup.childId === selectedChild.id
    ? currentGroup.group
    : relevantEnrollment(selectedChild?.inscripciones)?.grupo;
  const status = monitoringStatus(group, lastLocation, now);
  const copy = STATUS_COPY[status];
  const showMap = (status === 'active' || status === 'no-signal' || status === 'finished')
    && locationWithinTrip(group, lastLocation);
  const canRefresh = status === 'active' || status === 'no-signal';
  const canExportTracking = canExportDailyTracking(group, now);
  const childName = selectedChild?.nombres || 'el estudiante';
  const mapUrl = sharingMapUrl(selectedChild, group);
  const baggageUrl = luggageMapUrl(group);
  const showingSharedMap = Boolean(mapUrl);
  const lastSeen = locationTime(lastLocation, lastUpdate);
  const completedCheckpoints = checkpoints.filter((point) => point.status !== 'pending').length;
  const lastCompletedCheckpointIndex = checkpoints.reduce(
    (lastIndex, point, index) => point.status !== 'pending' ? index : lastIndex,
    -1,
  );
  const nextCheckpointIndex = checkpoints.findIndex(
    (point, index) => point.tracking_status === 'next'
      || (!point.tracking_status && point.status === 'pending' && index > lastCompletedCheckpointIndex),
  );
  const routeWindowStart = nextCheckpointIndex >= 0
    // El resumen siempre muestra contexto claro: el último realizado,
    // el evento que sigue y el próximo después de este.
    ? Math.max(0, nextCheckpointIndex - 1)
    : Math.max(0, checkpoints.length - 3);
  const focusedCheckpoints = showFullRoute
    ? checkpoints.map((point, index) => ({ point, index }))
    : checkpoints.slice(routeWindowStart, routeWindowStart + 3)
      .map((point, offset) => ({ point, index: routeWindowStart + offset }));

  useEffect(() => {
    if (!isOpen || !selectedChild?.id || !group?.id) return undefined;
    const controller = new AbortController();
    const fetchCheckpoints = async () => {
      setCheckpointLoading(true);
      setCheckpointError(false);
      try {
        const response = await fetch(`/hijo-location/${selectedChild.id}/checkpoints?grupo_id=${group.id}`, {
          credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: controller.signal,
        });
        if (!response.ok) throw new Error('No se pudo consultar el seguimiento');
        const data = await response.json();
        if (data.group) setCurrentGroup({ childId: selectedChild.id, group: data.group });
        setCheckpoints(data.checkpoints || []);
      } catch (error) {
        if (error.name !== 'AbortError') setCheckpointError(true);
      } finally {
        if (!controller.signal.aborted) setCheckpointLoading(false);
      }
    };
    setCheckpoints([]);
    fetchCheckpoints();
    const timer = window.setInterval(fetchCheckpoints, 5_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [isOpen, selectedChild?.id, group?.id]);

  useEffect(() => {
    setShowFullRoute(false);
  }, [isOpen, selectedChild?.id, group?.id]);

  const markers = useMemo(() => hasLocationCoords(lastLocation) ? [{
    longitude: lastLocation.longitude,
    latitude: lastLocation.latitude,
    title: `Ubicación del grupo de ${childName}`,
    description: currentAddress || '',
    color: '#b4232a',
    icon: '📍',
  }] : [], [lastLocation, childName, currentAddress]);

  useEffect(() => {
    if (!isOpen) return undefined;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const handleRefreshLocation = async () => {
    if (!selectedChild?.id || locationLoading) return;
    setLocationLoading(true);
    setLocationError(null);
    try {
      const response = await fetch(`/hijo-location/${selectedChild.id}/last`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      const { location } = await readLastLocationResponse(response);
      setLastLocation(location);
      setLastUpdate(location?.timestamp ? new Date(location.timestamp) : null);
      setNow(new Date());
      if (!location) {
        setCurrentAddress('');
      } else {
        try {
          const address = await mapboxService.reverseGeocode(location.longitude, location.latitude);
          setCurrentAddress(address.address || '');
        } catch {
          setCurrentAddress('');
        }
      }
    } catch {
      setLocationError('No se pudo actualizar la ubicación.');
    } finally {
      setLocationLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-labelledby="monitoring-title" className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-[#fff1f2] shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <h2 id="monitoring-title" className="text-lg font-bold text-gray-950">Seguimiento del viaje</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar ubicación" className="grid h-11 w-11 place-items-center rounded-xl text-brand hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><X size={22} /></button>
        </div>

        <section className="m-3 rounded-2xl border border-red-100 bg-white px-4 py-6 text-center sm:m-5 sm:px-6" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 text-left">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-brand"><MapPin size={27} aria-hidden="true" /></span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words text-lg font-bold text-gray-950">Ubicación de {childName}</h3>
                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${showingSharedMap || showMap ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                  <span className={`h-2 w-2 rounded-full ${showingSharedMap || showMap ? 'bg-green-600' : 'bg-gray-400'} ${status === 'active' ? 'motion-safe:animate-pulse' : ''}`} aria-hidden="true" />
                  <Satellite size={14} aria-hidden="true" />
                  {showingSharedMap ? 'Mapa GPS' : status === 'active' ? 'GPS activo' : showMap ? 'GPS registrado' : 'GPS en espera'}
                </span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{showingSharedMap ? 'Mapa del subgrupo' : copy.title}</p>
              </div>
            </div>
          </div>
          {!showingSharedMap && status !== 'active' && copy.description && <p className="mt-2 text-sm text-gray-600">{copy.description}</p>}

          <div className="mt-5 overflow-hidden rounded-2xl border border-red-100 bg-[#faf8f8] shadow-sm">
            {showingSharedMap ? (
              <iframe
                title={`Mapa GPS de ${childName}`}
                src={mapUrl}
                className="h-80 w-full bg-white sm:h-[28rem]"
              />
            ) : showMap ? (
              <div className="h-60 w-full sm:h-72">
                <ErrorBoundary>
                  <InteractiveMap
                    latitude={lastLocation.latitude}
                    longitude={lastLocation.longitude}
                    zoom={15}
                    height="100%"
                    markers={markers}
                    showControls={true}
                    className="!h-full w-full"
                  />
                </ErrorBoundary>
              </div>
            ) : (
              <div className="flex min-h-56 flex-col items-center justify-center px-5 py-8 text-center">
                <MapPin size={34} className="text-brand" aria-hidden="true" />
                <strong className="mt-2 text-gray-800">Área del mapa</strong>
                <p className="mt-1 text-sm text-gray-600">{locationLoading && canRefresh ? 'Consultando la ubicación…' : copy.map}</p>
              </div>
            )}
          </div>

          {showMap && <div className="mt-3 flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 text-left text-sm text-gray-700">
            <MapPin size={19} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <div><strong className="text-gray-900">{status === 'active' ? 'Última ubicación' : 'Última ubicación registrada'}</strong>
            {currentAddress && currentAddress !== 'Dirección no disponible' && <p className="mt-1">{currentAddress}</p>}
            {lastSeen && <p className="mt-1 text-gray-600">Actualizada: {lastSeen}</p>}</div>
          </div>}

          {baggageUrl && <section className="mt-5 overflow-hidden rounded-2xl border border-blue-100 bg-white text-left shadow-sm" aria-label="Ubicación del equipaje">
            <div className="flex items-center gap-3 border-b border-blue-100 bg-blue-50 px-4 py-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-blue-700"><MapPin size={21} aria-hidden="true" /></span>
              <div><h3 className="font-bold text-gray-950">Ubicación del equipaje</h3><p className="text-sm text-gray-600">Mapa GPS general del grupo</p></div>
            </div>
            <iframe title="Mapa GPS del equipaje" src={baggageUrl} className="h-72 w-full bg-white sm:h-80" loading="lazy" />
          </section>}

          {canRefresh && !showingSharedMap && <button type="button" onClick={handleRefreshLocation} disabled={locationLoading} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50 disabled:opacity-60">
            <RefreshCw size={18} className={locationLoading ? 'animate-spin' : ''} aria-hidden="true" />
            {locationLoading ? 'Actualizando…' : 'Actualizar ubicación'}
          </button>}

          <section className="mt-6 border-t border-gray-200 pt-5 text-left" aria-labelledby="trip-checkpoints-title">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 id="trip-checkpoints-title" className="text-lg font-bold text-gray-950">Recorrido</h3>
                {!!checkpoints.length && <p className="mt-1 text-sm text-gray-600">{completedCheckpoints} de {checkpoints.length} eventos realizados</p>}
              </div>
              {nextCheckpointIndex >= 0 && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-brand">Sigue el evento {nextCheckpointIndex + 1}</span>}
            </div>
            {!!checkpoints.length && <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100" aria-label={`${completedCheckpoints} de ${checkpoints.length} eventos realizados`} role="progressbar" aria-valuemin="0" aria-valuemax={checkpoints.length} aria-valuenow={completedCheckpoints}>
              <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${(completedCheckpoints / checkpoints.length) * 100}%` }} />
            </div>}
            {checkpointError ? <p role="status" className="mt-4 text-sm text-gray-700">No se pudo cargar el seguimiento. Se volverá a consultar en unos segundos.</p>
              : !checkpoints.length ? <p role="status" className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">{checkpointLoading ? 'Consultando puntos de control…' : 'Todavía no hay puntos de control registrados para este viaje.'}</p>
              : <>
                {!showFullRoute && checkpoints.length > focusedCheckpoints.length && <p className="mt-4 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">Mostramos los eventos cercanos al momento actual.</p>}
                <ol className={`mt-5 space-y-0 ${showFullRoute ? 'max-h-[32rem] overflow-y-auto pr-2' : ''}`}>{focusedCheckpoints.map(({ point, index }, visibleIndex) => {
                  const isCompleted = point.tracking_status === 'completed' || (!point.tracking_status && point.status !== 'pending');
                  const isNext = point.tracking_status === 'next' || (!point.tracking_status && index === nextCheckpointIndex);
                  const isMissed = point.tracking_status === 'missed' || (!point.tracking_status && point.status === 'pending' && index < lastCompletedCheckpointIndex);
                  const statusLabel = isCompleted ? 'Realizado' : isMissed ? 'Sin registro a tiempo' : isNext ? 'Siguiente evento' : 'Próximo';
                  return <li key={point.id} className={`relative flex gap-3 rounded-xl px-2 py-3 ${isNext ? 'border border-red-200 bg-red-50 shadow-sm' : isMissed ? 'bg-amber-50/70' : ''}`}>
                    {visibleIndex < focusedCheckpoints.length - 1 && <span className={`absolute bottom-0 left-[23px] top-11 w-0.5 ${isCompleted ? 'bg-green-200' : isMissed ? 'bg-amber-200' : 'bg-red-100'}`} aria-hidden="true" />}
                    <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${isCompleted ? 'bg-green-600 text-white' : isMissed ? 'bg-amber-100 text-amber-700' : isNext ? 'bg-brand text-white ring-4 ring-red-100' : 'bg-gray-100 text-gray-500'}`} aria-hidden="true">{isCompleted ? <Check size={17} /> : isMissed ? <CircleAlert size={17} /> : <Clock size={17} />}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`break-words text-base ${isNext ? 'font-bold text-gray-950' : 'font-medium text-gray-800'}`}>{point.description || 'Evento del recorrido'}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isCompleted ? 'bg-green-50 text-green-800' : isMissed ? 'bg-amber-100 text-amber-800' : isNext ? 'bg-red-100 text-brand' : 'bg-gray-100 text-gray-600'}`}>{statusLabel}</span>
                      </div>
                      {point.timestamp ? <time dateTime={point.timestamp} className="mt-1 block text-sm text-gray-600">{new Date(point.timestamp).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time> : <p className={`mt-1 text-sm ${isMissed ? 'text-amber-800' : 'text-gray-600'}`}>{isMissed ? 'Se avanzó al siguiente evento sin registrar este escaneo.' : 'Pendiente de escaneo'}</p>}
                      {point.verified_by && <p className="mt-2 flex items-center gap-1.5 text-sm text-green-800"><ShieldCheck size={16} className="shrink-0" aria-hidden="true" />Verificado por: {point.verified_by}</p>}
                      <span className={`mt-1 inline-block text-xs font-semibold ${isCompleted ? 'text-green-700' : isMissed ? 'text-amber-700' : isNext ? 'text-brand' : 'text-gray-500'}`}>Evento {index + 1} de {checkpoints.length}</span>
                    </div>
                  </li>;
                })}</ol>
                {checkpoints.length > 3 && <button type="button" onClick={() => setShowFullRoute((current) => !current)} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  {showFullRoute ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                  {showFullRoute ? 'Volver al evento actual' : `Ver recorrido completo (${checkpoints.length})`}
                </button>}
              </>}
          </section>
          {canExportTracking && !checkpointError && <a href={`/hijo-location/${selectedChild.id}/checkpoints/pdf?grupo_id=${group.id}`} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={20} aria-hidden="true" />Descargar seguimiento en PDF</a>}
          {!canExportTracking && <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">El reporte estará disponible al terminar el primer día del viaje. Después se actualiza con el recorrido acumulado de cada día y queda disponible al finalizar el viaje.</p>}
        </section>
      </div>
    </div>
  );
}
