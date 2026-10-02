import React, { useState, useEffect, useMemo } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import TextInput from '@/Components/TextInput';
import { Select } from '@/Components/ui';
import { AyudaHuecosMensaje, BotonesHuecosMensaje, LIMITE_MENSAJE_SEGUIMIENTO, mensajeRequiereMapa, useInsercionHueco } from '@/Components/HuecosMensaje';
import Swal from 'sweetalert2';

/** Texto corto en el <option>; el textarea recibe el mensaje completo. */
function etiquetaOpcionItinerario(item) {
  const texto = String(item.mensaje || '').replace(/\s+/g, ' ').trim();
  const corto = texto.length > 80 ? `${texto.slice(0, 80)}…` : texto;

  return `${item.hora} — ${corto || 'Sin texto'}`;
}

export default function Mensaje({
  subgrupo,
  padres = [],
  errors = {},
  diasItinerario = [],
  fechaHoy = '',
  esUnSoloDia = true,
}) {
  const [data, setData] = useState({
    descripcion: '',
    url_mapa: subgrupo?.url_mapa || '',
    latitud: null,
    longitud: null,
  });
  const [processing, setProcessing] = useState(false);
  const [geoloading, setGeoloading] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [fechaItinerario, setFechaItinerario] = useState(() => {
    if (diasItinerario.some((dia) => dia.fecha === fechaHoy)) {
      return fechaHoy;
    }

    return diasItinerario[0]?.fecha || '';
  });
  const [itinerarioId, setItinerarioId] = useState('');
  const { ref: mensajeRef, insertar } = useInsercionHueco(
    data.descripcion,
    (texto) => setData((prev) => ({ ...prev, descripcion: texto })),
  );
  const requiereMapa = mensajeRequiereMapa(data.descripcion);

  const diaSeleccionado = useMemo(
    () => diasItinerario.find((dia) => dia.fecha === fechaItinerario) || null,
    [diasItinerario, fechaItinerario]
  );
  const mensajesDelDia = diaSeleccionado?.items ?? [];
  const hayItinerarioEnElGrupo = diasItinerario.some((dia) => dia.items?.length > 0);

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const getGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocalización no soportada por este navegador');
      return;
    }

    setGeoloading(true);
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setData((prev) => ({
          ...prev,
          latitud: position.coords.latitude,
          longitud: position.coords.longitude,
        }));
        setGeoloading(false);
      },
      (error) => {
        let errorMessage = 'Error obteniendo ubicación';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Permiso de ubicación denegado';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Ubicación no disponible';
            break;
          case error.TIMEOUT:
            errorMessage = 'Tiempo agotado obteniendo ubicación';
            break;
        }
        setGeoError(errorMessage);
        setGeoloading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  useEffect(() => {
    getGeolocation();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!data.descripcion.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Campo requerido',
        text: 'Por favor, ingresa un mensaje para enviar.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    if (mensajeRequiereMapa(data.descripcion) && !data.url_mapa.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Enlace del mapa requerido',
        text: 'Pega el enlace de seguimiento GPS de este subgrupo.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    if (!data.latitud || !data.longitud) {
      Swal.fire({
        icon: 'warning',
        title: 'Ubicación requerida',
        text: 'Por favor, obtén tu ubicación antes de enviar el mensaje.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    if (padres.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Sin destinatarios',
        text: 'Este subgrupo no tiene padres inscritos para notificar.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    Swal.fire({
      icon: 'question',
      title: '¿Enviar mensaje?',
      html: `Se registrará el aviso y WhatsApp se enviará a los padres y familiares extra con notificaciones activas.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#059669',
    }).then((result) => {
      if (!result.isConfirmed) return;

      setProcessing(true);

      router.post(route('trazabilidad.enviar-mensaje', subgrupo.id), {
        descripcion: data.descripcion,
        url_mapa: data.url_mapa,
        latitud: data.latitud,
        longitud: data.longitud,
      }, {
        onError: (formErrors) => {
          const mensaje = formErrors.descripcion || formErrors.url_mapa || 'Error al enviar el mensaje. Intenta nuevamente.';
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: mensaje,
            confirmButtonColor: '#059669',
          });
          setProcessing(false);
        },
        onFinish: () => setProcessing(false),
      });
    });
  };

  const handleBack = () => {
    router.visit(route('trazabilidad.index'));
  };

  const cambiarFechaItinerario = (fecha) => {
    setFechaItinerario(fecha);
    setItinerarioId('');
  };

  const aplicarMensajeItinerario = (id) => {
    setItinerarioId(id);
    if (!id) return;

    const item = mensajesDelDia.find((mensaje) => String(mensaje.id) === String(id));
    if (!item) return;

    setData((prev) => ({ ...prev, descripcion: item.mensaje }));
  };

  return (
    <AuthenticatedLayout header="Enviar mensaje">
      <Head title="Trazabilidad - Enviar mensaje" />

      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        <div className="bg-white shadow-sm border-b border-gray-200 sticky top-16 lg:top-0 z-40">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-6">
            <div className="flex items-center justify-between">
              <button
                onClick={handleBack}
                className="flex items-center text-gray-600 hover:text-gray-900 transition-colors duration-200 group"
              >
                <svg className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="font-medium">Volver</span>
              </button>
              <div className="text-center">
                <h1 className="text-lg lg:text-2xl font-bold text-gray-900">Enviar mensaje</h1>
                <p className="text-sm lg:text-base text-gray-600 mt-1">WhatsApp a padres y familiares extra del subgrupo</p>
              </div>
              <div className="w-24"></div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 lg:p-8 mb-6">
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900 mb-2">{subgrupo?.nombre}</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm text-gray-600">
              <p><span className="font-medium text-gray-900">Grupo:</span> {subgrupo?.grupo?.nombre}</p>
              <p><span className="font-medium text-gray-900">Paquete:</span> {subgrupo?.grupo?.paquete?.nombre}</p>
              <p><span className="font-medium text-gray-900">TC:</span> {subgrupo?.tc?.name || 'Sin asignar'}</p>
              <p>
                <span className="font-medium text-gray-900">Fechas:</span>{' '}
                {subgrupo?.grupo?.fecha_inicio && subgrupo?.grupo?.fecha_fin
                  ? `${formatDate(subgrupo.grupo.fecha_inicio)} - ${formatDate(subgrupo.grupo.fecha_fin)}`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 mb-6">
            <InputLabel
              htmlFor={esUnSoloDia ? 'itinerario_id' : 'fecha_itinerario'}
              value="Mensaje del itinerario"
              className="text-lg font-semibold mb-3"
            />
            <div className={`grid grid-cols-1 gap-3 mb-4 ${esUnSoloDia ? '' : 'sm:grid-cols-2'}`}>
              {!esUnSoloDia && (
                <div>
                  <InputLabel htmlFor="fecha_itinerario" value="Día del viaje" className="text-sm font-semibold mb-2" />
                  <Select
                    id="fecha_itinerario"
                    value={fechaItinerario}
                    onChange={(e) => cambiarFechaItinerario(e.target.value)}
                    disabled={diasItinerario.length === 0}
                  >
                    {diasItinerario.length === 0 ? (
                      <option value="">Sin fechas de viaje</option>
                    ) : (
                      diasItinerario.map((dia) => (
                        <option key={dia.fecha} value={dia.fecha}>
                          Día {dia.numero} — {dia.etiqueta}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              )}
              <div>
                {!esUnSoloDia && (
                  <InputLabel htmlFor="itinerario_id" value="Mensaje" className="text-sm font-semibold mb-2" />
                )}
                <Select
                  id="itinerario_id"
                  value={itinerarioId}
                  onChange={(e) => aplicarMensajeItinerario(e.target.value)}
                  disabled={mensajesDelDia.length === 0}
                >
                  <option value="">
                    {mensajesDelDia.length === 0
                      ? 'No hay mensajes en este día'
                      : 'Elegir un mensaje del itinerario'}
                  </option>
                  {mensajesDelDia.map((item) => (
                    <option key={item.id} value={item.id}>
                      {etiquetaOpcionItinerario(item)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {!hayItinerarioEnElGrupo && subgrupo?.grupo?.id ? (
              <p className="text-sm text-gray-500 mb-4">
                Este grupo aún no tiene itinerario.{' '}
                <Link
                  href={route('grupos.itinerario.index', subgrupo.grupo.id)}
                  className="font-medium text-brand-dark hover:underline"
                >
                  Agregar mensajes
                </Link>
                {' '}o escribe el aviso a mano.
              </p>
            ) : mensajesDelDia.length === 0 ? (
              <p className="text-sm text-gray-500 mb-4">
                No hay mensajes de itinerario en esta fecha. Elige otro día o escribe el aviso a mano.
              </p>
            ) : (
              <p className="text-sm text-gray-500 mb-4">
                Al elegir un mensaje se copia al recuadro; puedes editarlo antes de enviar.
              </p>
            )}
            <InputLabel htmlFor="descripcion" value="Mensaje para los padres" className="text-lg font-semibold mb-3" />
            <BotonesHuecosMensaje onInsert={insertar} disabled={processing} />
            <AyudaHuecosMensaje className="mt-2 mb-3" />
            <textarea
              ref={mensajeRef}
              id="descripcion"
              value={data.descripcion}
              onChange={(e) => setData((prev) => ({ ...prev, descripcion: e.target.value }))}
              maxLength={LIMITE_MENSAJE_SEGUIMIENTO}
              className="w-full px-4 py-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-y text-base"
              rows={6}
              placeholder="Sr {padre}, su hijo {hijo} ya va en camino. Ubicación: {mapa}"
            />
            <InputError message={errors.descripcion} className="mt-2" />
            <div className="flex justify-between items-center mt-3 text-sm text-gray-500">
              <span>La ubicación GPS del envío se guarda con el aviso</span>
              <span>{data.descripcion?.length || 0}/{LIMITE_MENSAJE_SEGUIMIENTO}</span>
            </div>
            
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 mb-6">
            <InputLabel htmlFor="url_mapa" value="Enlace del mapa" className="text-lg font-semibold mb-3" />
            <TextInput
              id="url_mapa"
              type="url"
              value={data.url_mapa}
              onChange={(e) => setData((prev) => ({ ...prev, url_mapa: e.target.value }))}
              placeholder="https://gps..."
            />
            <InputError message={errors.url_mapa} className="mt-2" />
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 mb-6">
            <h3 className="text-lg font-semibold mb-4">Ubicación GPS</h3>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                {data.latitud && data.longitud ? (
                  <p className="text-green-700 font-medium">
                    Ubicación obtenida ({data.latitud.toFixed(6)}, {data.longitud.toFixed(6)})
                  </p>
                ) : geoError ? (
                  <p className="text-red-600 font-medium">{geoError}</p>
                ) : (
                  <p className="text-orange-600 font-medium">Obteniendo ubicación...</p>
                )}
              </div>
              <button
                type="button"
                onClick={getGeolocation}
                disabled={geoloading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {geoloading ? 'Obteniendo...' : 'Actualizar ubicación'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 mb-6">
            <h3 className="text-lg font-semibold mb-4">
              Padres y familiares que recibirán el mensaje ({padres.length})
            </h3>
            {padres.length === 0 ? (
              <p className="text-gray-500 text-sm">No hay padres inscritos en este subgrupo.</p>
            ) : (
              <ul className="space-y-3">
                {padres.map((padre) => (
                  <li key={padre.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">{padre.name}</p>
                      <p className="text-sm text-gray-500">
                        Hijo(s): {padre.hijos?.join(', ') || '—'}
                      </p>
                      {padre.contactos_extra?.length > 0 && (
                        <p className="text-sm text-gray-500">
                          También recibe: {padre.contactos_extra.map((contacto) => contacto.nombre).join(', ')}
                        </p>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-1 sm:mt-0">
                      {padre.phone || <span className="text-red-500">Sin teléfono</span>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="flex flex-col sm:flex-row gap-4">
              <SecondaryButton type="button" onClick={handleBack} className="flex-1 justify-center py-4">
                Cancelar
              </SecondaryButton>
              <PrimaryButton
                type="submit"
                disabled={processing || !data.descripcion.trim() || (requiereMapa && !data.url_mapa.trim()) || !data.latitud || !data.longitud || padres.length === 0}
                className="flex-1 justify-center py-4 bg-green-600 hover:bg-green-700"
              >
                {processing ? 'Enviando...' : 'Enviar WhatsApp a padres'}
              </PrimaryButton>
            </div>
          </form>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
