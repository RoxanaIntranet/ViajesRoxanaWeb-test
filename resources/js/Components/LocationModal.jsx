import { useEffect, useMemo, useState } from 'react';
import { MapPin, RefreshCw, X } from 'lucide-react';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import mapboxService from '@/services/mapboxService';
import { hasLocationCoords, readLastLocationResponse } from '@/utils/locationHelpers';
import { locationWithinTrip, monitoringStatus } from '@/utils/monitoringStatus';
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
    description: 'El período de monitoreo de este viaje ha terminado.',
    map: 'El monitoreo de este viaje ha finalizado.',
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
  const group = relevantEnrollment(selectedChild?.inscripciones)?.grupo;
  const status = monitoringStatus(group, lastLocation, now);
  const copy = STATUS_COPY[status];
  const showMap = (status === 'active' || status === 'no-signal')
    && locationWithinTrip(group, lastLocation);
  const canRefresh = status === 'active' || status === 'no-signal';
  const childName = selectedChild?.nombres || 'el estudiante';
  const lastSeen = locationTime(lastLocation, lastUpdate);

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
          <h2 id="monitoring-title" className="text-lg font-bold text-gray-950">Ubicación del viaje</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar ubicación" className="grid h-11 w-11 place-items-center rounded-xl text-brand hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><X size={22} /></button>
        </div>

        <section className="m-3 rounded-2xl border border-red-100 bg-white px-4 py-6 text-center sm:m-5 sm:px-6" aria-live="polite">
          <MapPin className="mx-auto text-brand" size={35} strokeWidth={2} aria-hidden="true" />
          <h3 className="mt-3 text-xl font-bold text-gray-950">{copy.title}</h3>
          <p className="mx-auto mt-2 max-w-md leading-relaxed text-gray-700">{copy.description}</p>
          {group && <p className="mt-2 text-sm text-gray-600">{group.nombre || 'Grupo de viaje'} · {tripDateRange(group)}</p>}

          <div className="mt-5 overflow-hidden rounded-xl border border-dashed border-red-200 bg-[#faf8f8]">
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

          {showMap && <div className="mt-3 text-left text-sm text-gray-700">
            <strong>{status === 'active' ? 'Última ubicación' : 'Última ubicación registrada'}</strong>
            {currentAddress && <p className="mt-1">{currentAddress}</p>}
            {lastSeen && <p className="mt-1">Actualizada: {lastSeen}</p>}
          </div>}

          {canRefresh && <button type="button" onClick={handleRefreshLocation} disabled={locationLoading} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50 disabled:opacity-60">
            <RefreshCw size={18} className={locationLoading ? 'animate-spin' : ''} aria-hidden="true" />
            {locationLoading ? 'Actualizando…' : 'Actualizar ubicación'}
          </button>}

          <p className="mt-5 border-t border-gray-200 pt-4 text-sm leading-relaxed text-gray-600">Este servicio muestra la ubicación del grupo o vehículo cuando está disponible. No es una ubicación individual del estudiante.</p>
        </section>
      </div>
    </div>
  );
}
