import { useState, useMemo } from 'react';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import mapboxService from '@/services/mapboxService';
import { formatDateSafe } from '@/utils/dateUtils';
import {
  EMPTY_LOCATION_HINT,
  EMPTY_LOCATION_TITLE,
  hasLocationCoords,
  readLastLocationResponse,
} from '@/utils/locationHelpers';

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
  locationError,
  setLocationError
}) {
  const childName = selectedChild?.nombres || 'Su hijo(a)';
  const [mapCenterOverride, setMapCenterOverride] = useState(null);

  // Función para crear fecha local sin problemas de zona horaria
  const createLocalDate = (dateString) => {
    if (!dateString) return null;
    if (dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = dateString.split('-');
      return new Date(year, month - 1, day); // month - 1 porque los meses en JS van de 0-11
    }
    return new Date(dateString);
  };

  // Función para verificar si estamos dentro del rango de fechas del grupo
  const isWithinGroupDates = useMemo(() => {
    if (!selectedChild?.inscripciones || selectedChild.inscripciones.length === 0) {
      return false;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalizar a medianoche para comparación de fechas

    // Verificar si alguna inscripción tiene fechas válidas
    return selectedChild.inscripciones.some(inscripcion => {
      const grupo = inscripcion.grupo;
      if (!grupo?.fecha_inicio || !grupo?.fecha_fin) {
        return false;
      }

      const fechaInicio = createLocalDate(grupo.fecha_inicio);
      const fechaFin = createLocalDate(grupo.fecha_fin);
      
      if (!fechaInicio || !fechaFin) {
        return false;
      }
      
      fechaInicio.setHours(0, 0, 0, 0);
      fechaFin.setHours(23, 59, 59, 999); // Incluir todo el día final

      return today >= fechaInicio && today <= fechaFin;
    });
  }, [selectedChild]);

  const handleRefreshLocation = async () => {
    if (!selectedChild?.id) return;
    setLocationLoading(true);
    setLocationError(null);
    try {
      const response = await fetch(`/hijo-location/${selectedChild.id}/last`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'same-origin'
      });

      const { location } = await readLastLocationResponse(response);

      if (location) {
        setLastLocation(location);
        setLastUpdate(new Date(location.timestamp));

        try {
          const addressData = await mapboxService.reverseGeocode(
            location.longitude,
            location.latitude
          );
          setCurrentAddress(addressData.address);
        } catch (geoError) {
          console.error('Error en geocodificación inversa:', geoError);
          setCurrentAddress('Dirección no disponible');
        }
      } else {
        setLastLocation(null);
        setCurrentAddress(EMPTY_LOCATION_TITLE);
        setLocationError(null);
      }
    } catch (error) {
      console.error('Error refrescando ubicación:', error);
      setLastLocation(null);
      setCurrentAddress(EMPTY_LOCATION_TITLE);
      setLocationError(null);
    } finally {
      setLocationLoading(false);
    }
  };

  const hasCoords = hasLocationCoords(lastLocation);

  const markers = useMemo(() => (
    hasLocationCoords(lastLocation) ? [{
      longitude: lastLocation.longitude,
      latitude: lastLocation.latitude,
      title: `Ubicación de ${childName}`,
      description: currentAddress || '',
      color: '#EF4444',
      icon: '📍'
    }] : []
  ), [lastLocation, childName, currentAddress]);

  // No mostrar el modal si no está abierto o si no estamos dentro del rango de fechas del grupo
  if (!isOpen) return null;
  
  // Si estamos fuera del rango de fechas, mostrar mensaje informativo
  if (!isWithinGroupDates) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6">
        <div 
          className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
          onClick={onClose}
        />
        
        <div className="relative bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900">Ubicación no disponible</h2>
            </div>
            <button 
              onClick={onClose}
              className="inline-flex items-center justify-center h-10 w-10 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              title="Cerrar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a2 2 0 012-2h4a2 2 0 012 2v4m-6 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M3 7h18l-1 13a2 2 0 01-2 2H6a2 2 0 01-2-2L3 7z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Fuera del período de viaje</h3>
            <p className="text-gray-600 mb-4">
              La ubicación de <strong>{childName}</strong> solo está disponible durante las fechas del viaje del grupo.
            </p>
            
            {selectedChild?.inscripciones && selectedChild.inscripciones.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-4 text-left">
                <h4 className="font-medium text-gray-900 mb-2">Fechas de viaje:</h4>
                {selectedChild.inscripciones.map((inscripcion, index) => (
                  <div key={index} className="text-sm text-gray-600 mb-1">
                    <strong>{inscripcion.grupo.nombre}:</strong> {' '}
                    {formatDateSafe(inscripcion.grupo.fecha_inicio)} - {' '}
                    {formatDateSafe(inscripcion.grupo.fecha_fin)}
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="flex justify-center">
            <button
              onClick={onClose}
              className="px-6 py-2 bg-amber-600 text-white rounded-xl hover:bg-amber-700 transition-colors font-medium"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Configuración optimizada para que el mapa ocupe ~90%
  const modalClasses = 'relative bg-white rounded-3xl w-full max-w-7xl h-[90vh] overflow-hidden shadow-2xl flex flex-col';
  const mapContainerClasses = 'flex-1 relative w-full';

  const initialLat = hasCoords ? lastLocation.latitude : 4.6097;
  const initialLng = hasCoords ? lastLocation.longitude : -74.0817;
  const initialZoom = hasCoords ? 15 : 12;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6">
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />
      
      <div className={modalClasses}>
        {/* Header compacto - ~10% */}
        <div className="flex-shrink-0 border-b border-gray-100">
          <div className="flex items-center justify-between p-4 md:p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-bold text-gray-900">Ubicación de {childName}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={onClose}
                className="inline-flex items-center justify-center h-10 w-10 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                title="Cerrar"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* CONTENIDO - ~90% del espacio */}
        <div className={mapContainerClasses}>
          <div className="absolute inset-0 p-3">
              {hasCoords ? (
                <div className="h-full w-full rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10">
                  <ErrorBoundary>
                    <InteractiveMap
                      latitude={mapCenterOverride?.lat ?? initialLat}
                      longitude={mapCenterOverride?.lng ?? initialLng}
                      zoom={initialZoom}
                      height="100%"
                      markers={markers}
                      showControls={true}
                      className="!h-full w-full"
                      onMarkerClick={(marker) => {
                        console.log('Marcador clickeado:', marker);
                      }}
                    />
                  </ErrorBoundary>
                </div>
              ) : (
                <div className="h-full w-full rounded-2xl bg-slate-50 ring-1 ring-black/5 flex items-center justify-center px-6">
                  <div className="max-w-sm text-center">
                    {locationLoading ? (
                      <>
                        <span className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
                        <p className="mt-4 text-sm text-slate-600">Consultando ubicación...</p>
                      </>
                    ) : (
                      <>
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-200">
                          <svg className="h-7 w-7 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-800">{EMPTY_LOCATION_TITLE}</h3>
                        <p className="mt-2 text-sm text-slate-500">{EMPTY_LOCATION_HINT}</p>
                        <button
                          type="button"
                          onClick={handleRefreshLocation}
                          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-100"
                        >
                          Actualizar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

          {hasCoords && locationLoading && (
            <div className="absolute top-6 right-6 z-10">
              <div className="px-4 py-2.5 rounded-xl bg-white/95 backdrop-blur-sm border border-gray-200 shadow-lg">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <span className="animate-spin h-4 w-4 border-2 border-gray-300 border-t-blue-600 rounded-full" />
                  Actualizando
                </span>
              </div>
            </div>
          )}

          {hasCoords && (
            <div className="absolute bottom-6 left-6 z-10 max-w-xs">
              <div className="px-4 py-3 rounded-xl bg-white/95 backdrop-blur-sm border border-gray-200 shadow-lg">
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 ${lastLocation ? 'bg-green-500' : 'bg-gray-400'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-gray-900 mb-1">
                      {lastLocation ? 'Última ubicación' : 'Sin datos'}
                    </div>
                    {currentAddress && (
                      <div className="text-xs text-gray-600 truncate">
                        {currentAddress}
                      </div>
                    )}
                    {lastUpdate && (
                      <div className="text-xs text-gray-500 mt-1">
                        {lastUpdate.toLocaleTimeString()}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
