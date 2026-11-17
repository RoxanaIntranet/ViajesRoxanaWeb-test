import React, { useState, useEffect, useMemo } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import TextInput from '@/Components/TextInput';
import { Select } from '@/Components/ui';
import { AyudaHuecosMensaje, BotonesHuecosMensaje, LIMITE_MENSAJE_SEGUIMIENTO, mensajeRequiereMapa, OpcionSinPlantilla, useInsercionHueco } from '@/Components/HuecosMensaje';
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
    usar_plantilla: true,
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
  const requiereMapa = mensajeRequiereMapa(data.descripcion, data.usar_plantilla);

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
        confirmButtonColor: '#b9272d',
      });
      return;
    }

    if (mensajeRequiereMapa(data.descripcion, data.usar_plantilla) && !data.url_mapa.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Enlace del mapa requerido',
        text: 'Pega el enlace de seguimiento GPS de este subgrupo.',
        confirmButtonColor: '#b9272d',
      });
      return;
    }

    if (!data.latitud || !data.longitud) {
      Swal.fire({
        icon: 'warning',
        title: 'Ubicación requerida',
        text: 'Por favor, obtenga su ubicación antes de enviar el mensaje.',
        confirmButtonColor: '#b9272d',
      });
      return;
    }

    if (padres.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Sin destinatarios',
        text: 'Este subgrupo no tiene padres inscritos para notificar.',
        confirmButtonColor: '#b9272d',
      });
      return;
    }

    Swal.fire({
      icon: 'question',
      title: '¿Enviar mensaje?',
      html: data.usar_plantilla
        ? 'Se registrará el aviso. Si el texto no usa botones, sale con el saludo, el hijo y el mapa.'
        : 'Se registrará el aviso. El WhatsApp sale con el texto escrito, sin la plantilla.',
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#b9272d',
    }).then((result) => {
      if (!result.isConfirmed) return;

      setProcessing(true);

      router.post(route('trazabilidad.enviar-mensaje', subgrupo.id), {
        descripcion: data.descripcion,
        usar_plantilla: data.usar_plantilla,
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
            confirmButtonColor: '#b9272d',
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

    setData((prev) => ({
      ...prev,
      descripcion: item.mensaje,
      usar_plantilla: item.usar_plantilla !== false,
    }));
  };

  return (
    <AuthenticatedLayout header="Enviar mensaje">
      <Head title="Trazabilidad - Enviar mensaje" />

      <div className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/50 to-amber-50/70 py-6 lg:py-8">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] px-5 py-6 text-white shadow-[0_16px_40px_rgba(143,37,42,0.2)] lg:px-8 lg:py-8">
            <div className="absolute -right-12 -top-20 h-48 w-48 rounded-full border border-white/20 bg-white/5" />
            <div className="absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-orange-300/10 blur-2xl" />
            <div className="flex items-center justify-between">
              <button
                onClick={handleBack}
                className="group relative flex items-center rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-white/20"
              >
                <svg className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="font-medium">Volver</span>
              </button>
              <div className="relative px-3 text-center">
                <span className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-red-50">
                  Comunicación del viaje
                </span>
                <h1 className="text-xl font-bold lg:text-2xl">Enviar mensaje</h1>
                <p className="mt-1 hidden text-sm text-red-50/90 sm:block lg:text-base">WhatsApp a padres y familiares extra del subgrupo</p>
              </div>
              <div className="w-[82px] sm:w-24"></div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div className="mb-6 overflow-hidden rounded-2xl border border-red-100 bg-white/95 shadow-[0_10px_30px_rgba(85,25,28,0.08)]">
            <div className="border-b border-red-100 bg-gradient-to-r from-red-50 to-orange-50/70 px-6 py-5 lg:px-8">
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-[#b9272d]">Subgrupo seleccionado</p>
              <h2 className="text-xl font-bold text-slate-900 lg:text-2xl">{subgrupo?.nombre}</h2>
            </div>
            <div className="grid grid-cols-1 gap-px bg-red-100/70 text-sm sm:grid-cols-2">
              <p className="bg-white px-6 py-4 text-slate-600"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Grupo</span><span className="font-semibold text-slate-900">{subgrupo?.grupo?.nombre}</span></p>
              <p className="bg-white px-6 py-4 text-slate-600"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Paquete</span><span className="font-semibold text-slate-900">{subgrupo?.grupo?.paquete?.nombre}</span></p>
              <p className="bg-white px-6 py-4 text-slate-600"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">TC asignado</span><span className="font-semibold text-slate-900">{subgrupo?.tc?.name || 'Sin asignar'}</span></p>
              <p>
                <span className="block bg-white px-6 py-4 text-slate-600">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Fechas del viaje</span>
                  <span className="font-semibold text-slate-900">
                    {subgrupo?.grupo?.fecha_inicio && subgrupo?.grupo?.fecha_fin
                      ? `${formatDate(subgrupo.grupo.fecha_inicio)} - ${formatDate(subgrupo.grupo.fecha_fin)}`
                      : '—'}
                  </span>
                </span>
              </p>
            </div>
          </div>

          <div className="mb-6 rounded-2xl border border-red-100 bg-white/95 p-6 shadow-[0_10px_30px_rgba(85,25,28,0.08)]">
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
                Al elegir un mensaje se copia al recuadro; puede editarlo antes de enviar.
              </p>
            )}
            <InputLabel htmlFor="descripcion" value="Mensaje para los padres" className="text-lg font-semibold mb-3" />
            <BotonesHuecosMensaje onInsert={insertar} disabled={processing} />
            <AyudaHuecosMensaje className="mt-2 mb-3">
              {data.usar_plantilla
                ? 'Sin botones, este aviso se envuelve en el saludo, el hijo y el mapa.'
                : 'El texto sale tal cual. Los botones ponen el dato de cada familia.'}
            </AyudaHuecosMensaje>
            <textarea
              ref={mensajeRef}
              id="descripcion"
              value={data.descripcion}
              onChange={(e) => setData((prev) => ({ ...prev, descripcion: e.target.value }))}
              maxLength={LIMITE_MENSAJE_SEGUIMIENTO}
              className="w-full resize-y rounded-xl border border-slate-300 px-4 py-4 text-base transition focus:border-[#b9272d] focus:ring-2 focus:ring-red-200"
              rows={6}
              placeholder="Sr {padre}, su hijo {hijo} ya va en camino. Ubicación: {mapa}"
            />
            <InputError message={errors.descripcion} className="mt-2" />
            <div className="flex justify-between items-center mt-3 text-sm text-gray-500">
              <span>La ubicación GPS del envío se guarda con el aviso</span>
              <span>{data.descripcion?.length || 0}/{LIMITE_MENSAJE_SEGUIMIENTO}</span>
            </div>
            <OpcionSinPlantilla
              id="sin-plantilla-trazabilidad"
              checked={!data.usar_plantilla}
              disabled={processing}
              onChange={(sinPlantilla) => setData((prev) => ({ ...prev, usar_plantilla: !sinPlantilla }))}
            />
            
          </div>

          <div className="mb-6 rounded-2xl border border-red-100 bg-white/95 p-6 shadow-[0_10px_30px_rgba(85,25,28,0.08)]">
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

          <div className="mb-6 rounded-2xl border border-red-100 bg-white/95 p-6 shadow-[0_10px_30px_rgba(85,25,28,0.08)]">
            <h3 className="mb-4 text-lg font-semibold text-slate-900">Ubicación GPS</h3>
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
                className="rounded-xl bg-[#b9272d] px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-[#8f252a] disabled:opacity-50"
              >
                {geoloading ? 'Obteniendo...' : 'Actualizar ubicación'}
              </button>
            </div>
          </div>

          <div className="mb-6 rounded-2xl border border-red-100 bg-white/95 p-6 shadow-[0_10px_30px_rgba(85,25,28,0.08)]">
            <h3 className="text-lg font-semibold mb-4">
              Padres y familiares que recibirán el mensaje ({padres.length})
            </h3>
            {padres.length === 0 ? (
              <p className="text-gray-500 text-sm">No hay padres inscritos en este subgrupo.</p>
            ) : (
              <ul className="space-y-3">
                {padres.map((padre) => (
                  <li key={padre.id} className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/80 p-4 transition hover:border-red-100 hover:bg-red-50/40 sm:flex-row sm:items-center sm:justify-between">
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
                className="flex-1 justify-center bg-[#b9272d] py-4 shadow-sm hover:bg-[#8f252a] focus:bg-[#8f252a] active:bg-[#7b1f24]"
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
