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

// Función helper para detectar URLs en texto
const detectURL = (text) => {
  if (!text) return null;
  
  // Primero buscar URLs completas con protocolo
  let urlRegex = /(https?:\/\/[^\s<>"']+)/gi;
  let match = text.match(urlRegex);
  
  // Si no encuentra, buscar dominios que parezcan URLs (ej: webrunnertrackgps.com/...)
  if (!match) {
    urlRegex = /([a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s<>"']*)/gi;
    match = text.match(urlRegex);
    if (match) {
      // Agregar https:// si no tiene protocolo
      match[0] = match[0].startsWith('http') ? match[0] : 'https://' + match[0];
    }
  }
  
  return match ? match[0] : null;
};

// Función helper para extraer texto sin URL
const getTextWithoutURL = (text) => {
  if (!text) return '';
  
  // Remover URLs completas con protocolo
  let urlRegex = /(https?:\/\/[^\s<>"']+)/gi;
  let cleanText = text.replace(urlRegex, '').trim();
  
  // Remover también dominios que parezcan URLs
  urlRegex = /([a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s<>"']*)/gi;
  cleanText = cleanText.replace(urlRegex, '').trim();
  
  return cleanText;
};

// Componente mejorado para el botón de tiempo real
const RealTimeButton = ({ url, size = 'normal', className = '' }) => {
  const [isPressed, setIsPressed] = useState(false);
  
  const sizeClasses = {
    small: 'px-2 py-1 text-xs gap-1.5',
    normal: 'px-3 py-1.5 text-xs gap-2',
    large: 'px-4 py-2 text-sm gap-2'
  };
  
  const iconSizes = {
    small: 'w-2.5 h-2.5',
    normal: 'w-3 h-3', 
    large: 'w-4 h-4'
  };

  return (
    <a 
      href={url} 
      target="_blank" 
      rel="noopener noreferrer"
      className={`
        inline-flex items-center justify-center font-medium text-white 
        bg-gradient-to-r from-red-500 to-red-600 
        hover:from-red-600 hover:to-red-700 
        active:from-red-700 active:to-red-800
        rounded-lg shadow-md hover:shadow-lg
        transform transition-all duration-200 ease-in-out
        hover:scale-105 active:scale-95
        focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1
        ${sizeClasses[size]}
        ${isPressed ? 'scale-95' : ''}
        ${className}
      `}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      title="Ver ubicación en tiempo real en nueva ventana"
      aria-label="Ver transmisión en tiempo real"
    >
      {/* Ícono de transmisión en vivo */}
      <svg 
        className={`${iconSizes[size]} animate-pulse`} 
        fill="currentColor" 
        viewBox="0 0 24 24"
      >
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        <circle cx="12" cy="12" r="3"/>
        <path d="M12 1C5.925 1 1 5.925 1 12s4.925 11 11 11 11-4.925 11-11S18.075 1 12 1zm0 18c-3.86 0-7-3.14-7-7s3.14-7 7-7 7 3.14 7 7-3.14 7-7 7z" 
              fillOpacity="0.3"/>
      </svg>
      
      <span>Ver en tiempo real</span>
      
      {/* Ícono de enlace externo pequeño */}
      <svg 
        className={`${iconSizes[size]} opacity-70`} 
        fill="none" 
        stroke="currentColor" 
        viewBox="0 0 24 24"
      >
        <path 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          strokeWidth={2.5} 
          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" 
        />
      </svg>
      
      {/* Efecto de brillo */}
      <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-20 transition-opacity duration-300 transform -skew-x-12" />
    </a>
  );
};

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
  const childName = selectedChild?.nombres || 'Tu hijo';
  const [mapCenterOverride, setMapCenterOverride] = useState(null);
  const [activeTab, setActiveTab] = useState('map'); // 'map' o 'live'

  // Detectar si hay URL en la descripción para mostrar pestañas
  const liveUrl = useMemo(() => {
    return lastLocation?.descripcion ? detectURL(lastLocation.descripcion) : null;
  }, [lastLocation?.descripcion]);

  const showTabs = Boolean(liveUrl);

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
      description: lastLocation.descripcion || currentAddress,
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
                {lastLocation?.descripcion && (
                  <div className="mt-2">
                    {(() => {
                      const url = detectURL(lastLocation.descripcion);
                      const textWithoutURL = getTextWithoutURL(lastLocation.descripcion);
                      
                      return (
                        <div className="flex flex-col gap-2">
                          {textWithoutURL && (
                            <p className="text-sm text-gray-600">{textWithoutURL}</p>
                          )}
                          {url && !showTabs && (
                            <div className="flex items-center gap-2">
                              <RealTimeButton url={url} size="normal" />
                              <div className="hidden sm:block">
                                <div className="flex items-center gap-1 px-2 py-1 bg-green-50 border border-green-200 rounded-md">
                                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                  <span className="text-xs font-medium text-green-700">En vivo</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()
                    }
                  </div>
                )}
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

          {/* Pestañas - Solo mostrar si hay URL en vivo */}
          {showTabs && (
            <div className="px-4 md:px-6">
              <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setActiveTab('map')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                    activeTab === 'map'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                  Mapa Local
                </button>
                <button
                  onClick={() => setActiveTab('live')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                    activeTab === 'live'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18l8.5-5L5 8v10z" />
                    </svg>
                  </div>
                  Tiempo Real
                </button>
              </div>
            </div>
          )}
        </div>

        {/* CONTENIDO - ~90% del espacio */}
        <div className={mapContainerClasses}>
          {/* Pestaña del Mapa Local */}
          {(!showTabs || activeTab === 'map') && (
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
          )}

          {/* Pestaña del Mapa en Tiempo Real */}
          {showTabs && activeTab === 'live' && liveUrl && (
            <div className="absolute inset-0 p-3">
              <div className="h-full w-full rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10 bg-white">
                <div className="h-full w-full relative">
                  {/* Header del iframe con indicador en vivo */}
                  <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                      <span className="text-sm font-medium">Transmisión en Tiempo Real</span>
                    </div>
                    <a 
                      href={liveUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-white/80 hover:text-white transition-colors"
                      title="Abrir en nueva ventana"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </div>
                  
                  {/* Iframe del mapa en tiempo real */}
                  <iframe
                    src={liveUrl}
                    className="w-full h-full border-0 pt-10"
                    title={`Mapa en tiempo real de ${childName}`}
                    allow="geolocation; fullscreen"
                    loading="lazy"
                    onLoad={() => {
                      // Ocultar overlay de carga cuando el iframe se haya cargado
                      const loadingOverlay = document.getElementById('iframe-loading');
                      if (loadingOverlay) {
                        loadingOverlay.style.display = 'none';
                      }
                    }}
                    onError={(e) => {
                      console.error('Error cargando iframe:', e);
                      // Mostrar mensaje de error en lugar del overlay de carga
                      const loadingOverlay = document.getElementById('iframe-loading');
                      if (loadingOverlay) {
                        loadingOverlay.innerHTML = `
                          <div class="text-center">
                            <svg class="w-12 h-12 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p class="text-gray-600 text-sm mb-2">Error al cargar el mapa en tiempo real</p>
                            <a href="${liveUrl}" target="_blank" rel="noopener noreferrer" class="text-red-600 hover:text-red-700 text-sm underline">
                              Abrir en nueva ventana
                            </a>
                          </div>
                        `;
                      }
                    }}
                  />
                  
                  {/* Overlay de carga */}
                  <div className="absolute inset-0 bg-gray-50 flex items-center justify-center" id="iframe-loading">
                    <div className="text-center">
                      <div className="animate-spin h-8 w-8 border-4 border-red-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                      <p className="text-gray-600 text-sm">Cargando mapa en tiempo real...</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Controles flotantes mejorados - Solo en pestaña de mapa local */}
          {(!showTabs || activeTab === 'map') && hasCoords && locationLoading && (
            <div className="absolute top-6 right-6 z-10">
              <div className="px-4 py-2.5 rounded-xl bg-white/95 backdrop-blur-sm border border-gray-200 shadow-lg">
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <span className="animate-spin h-4 w-4 border-2 border-gray-300 border-t-blue-600 rounded-full" />
                  Actualizando
                </span>
              </div>
            </div>
          )}

          {/* Información de ubicación - Solo en pestaña de mapa local */}
          {(!showTabs || activeTab === 'map') && hasCoords && (
            <div className="absolute bottom-6 left-6 z-10 max-w-xs">
              <div className="px-4 py-3 rounded-xl bg-white/95 backdrop-blur-sm border border-gray-200 shadow-lg">
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 ${lastLocation ? 'bg-green-500' : 'bg-gray-400'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-gray-900 mb-1">
                      {lastLocation ? 'Última ubicación' : 'Sin datos'}
                    </div>
                    {lastLocation.descripcion && (
                      <div className="mb-2">
                        {(() => {
                          const url = detectURL(lastLocation.descripcion);
                          const textWithoutURL = getTextWithoutURL(lastLocation.descripcion);
                          
                          return (
                            <div className="flex flex-col gap-1.5">
                              {textWithoutURL && (
                                <div className="text-xs text-gray-700 font-medium">
                                  {textWithoutURL}
                                </div>
                              )}
                              {url && !showTabs && (
                                <RealTimeButton url={url} size="small" className="self-start" />
                              )}
                            </div>
                          );
                        })()
                        }
                      </div>
                    )}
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
