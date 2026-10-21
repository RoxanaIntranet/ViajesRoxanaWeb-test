import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Download, MapPin, RefreshCw, Satellite, ShieldCheck, X } from 'lucide-react';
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
    description: 'No se recibe una ubicación reciente. Mostramos la última ubicación registrada si está disponible.',
    map: 'Todavía no hay coordenadas para mostrar en el mapa.',
  },
  finished: {
    title: 'Viaje finalizado',
    description: '',
    map: 'No hay una ubicación registrada para este viaje.',
  },
};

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
  const lastSeen = locationTime(lastLocation, lastUpdate);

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
                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${showMap ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                  <span className={`h-2 w-2 rounded-full ${showMap ? 'bg-green-600' : 'bg-gray-400'} ${status === 'active' ? 'motion-safe:animate-pulse' : ''}`} aria-hidden="true" />
                  <Satellite size={14} aria-hidden="true" />
                  {status === 'active' ? 'GPS activo' : showMap ? 'GPS registrado' : 'GPS en espera'}
                </span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{copy.title}</p>
              </div>
            </div>
          </div>
          {status !== 'active' && copy.description && <p className="mt-2 text-sm text-gray-600">{copy.description}</p>}

          <div className="mt-5 overflow-hidden rounded-2xl border border-red-100 bg-[#faf8f8] shadow-sm">
            {showMap ? (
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

          {canRefresh && <button type="button" onClick={handleRefreshLocation} disabled={locationLoading} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50 disabled:opacity-60">
            <RefreshCw size={18} className={locationLoading ? 'animate-spin' : ''} aria-hidden="true" />
            {locationLoading ? 'Actualizando…' : 'Actualizar ubicación'}
          </button>}

          <section className="mt-6 border-t border-gray-200 pt-5 text-left" aria-labelledby="trip-checkpoints-title">
            <h3 id="trip-checkpoints-title" className="text-lg font-bold text-gray-950">Recorrido</h3>
            {checkpointError ? <p role="status" className="mt-4 text-sm text-gray-700">No se pudo cargar el seguimiento. Se volverá a consultar en unos segundos.</p>
              : !checkpoints.length ? <p role="status" className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">{checkpointLoading ? 'Consultando puntos de control…' : 'Todavía no hay puntos de control registrados para este viaje.'}</p>
              : <ol className="mt-5 space-y-0">{checkpoints.map((point, index) => <li key={point.id} className="relative flex gap-3 pb-6 last:pb-0">
                {index < checkpoints.length - 1 && <span className="absolute bottom-0 left-[15px] top-8 w-0.5 bg-red-100" aria-hidden="true" />}
                <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${point.status === 'pending' ? 'bg-gray-100 text-gray-500' : 'bg-brand text-white'}`} aria-hidden="true">{point.status === 'pending' ? <Clock size={17} /> : <Check size={17} />}</span>
                <div className="min-w-0 flex-1">
                  <p className={`break-words text-base ${index === 0 ? 'font-bold text-gray-950' : 'font-medium text-gray-800'}`}>{point.description || 'Punto de control registrado'}</p>
                  {point.timestamp ? <time dateTime={point.timestamp} className="mt-1 block text-sm text-gray-600">{new Date(point.timestamp).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time> : <p className="mt-1 text-sm text-gray-600">Pendiente de escaneo</p>}
                  {point.verified_by && <p className="mt-2 flex items-center gap-1.5 text-sm text-green-800"><ShieldCheck size={16} className="shrink-0" aria-hidden="true" />Verificado por: {point.verified_by}</p>}
                  <span className="mt-1 inline-block text-xs font-semibold text-brand">Punto de control {index + 1}</span>
                </div>
              </li>)}</ol>}
          </section>
          {canExportTracking && !checkpointError && <a href={`/hijo-location/${selectedChild.id}/checkpoints/pdf?grupo_id=${group.id}`} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={20} aria-hidden="true" />Descargar seguimiento en PDF</a>}
          {!canExportTracking && <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">El reporte estará disponible al terminar el primer día del viaje. Después se actualiza con el recorrido acumulado de cada día y queda disponible al finalizar el viaje.</p>}
        </section>
      </div>
    </div>
  );
}
