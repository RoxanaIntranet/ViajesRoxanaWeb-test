import React, { useState, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import TextInput from '@/Components/TextInput';
import Swal from 'sweetalert2';

// Cada atajo tiene color propio para distinguir el tipo de aviso de un vistazo.
const ATAJOS_MENSAJE = [
  {
    texto: 'Ya subió al bus',
    clases: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100',
    clasesActivo: 'bg-blue-600 text-white border-blue-600',
  },
  {
    texto: 'Está en el hotel',
    clases: 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100',
    clasesActivo: 'bg-purple-600 text-white border-purple-600',
  },
  {
    texto: 'Llegó a su destino',
    clases: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    clasesActivo: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    texto: 'Está en almuerzo',
    clases: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
    clasesActivo: 'bg-amber-600 text-white border-amber-600',
  },
  {
    texto: 'Está de regreso',
    clases: 'bg-green-50 text-green-800 border-green-200 hover:bg-green-100',
    clasesActivo: 'bg-green-600 text-white border-green-600',
  },
];

export default function Mensaje({ subgrupo, padres = [], errors = {} }) {
  const [data, setData] = useState({
    descripcion: '',
    url_mapa: subgrupo?.url_mapa || '',
    latitud: null,
    longitud: null,
  });
  const [processing, setProcessing] = useState(false);
  const [geoloading, setGeoloading] = useState(false);
  const [geoError, setGeoError] = useState(null);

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

    if (!data.url_mapa.trim()) {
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
      html: `Se enviará WhatsApp a los padres y a los familiares extra con notificaciones activas.`,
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

  const aplicarAtajo = (texto) => {
    setData((prev) => ({ ...prev, descripcion: texto }));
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
            <InputLabel htmlFor="descripcion" value="Mensaje para los padres" className="text-lg font-semibold mb-3" />
            <p className="text-sm text-gray-500 mb-3">Atajos: toca uno para rellenar el mensaje. Luego puedes editarlo.</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {ATAJOS_MENSAJE.map((atajo) => {
                const seleccionado = data.descripcion === atajo.texto;
                return (
                  <button
                    key={atajo.texto}
                    type="button"
                    onClick={() => aplicarAtajo(atajo.texto)}
                    className={`px-3 py-2 rounded-full text-sm font-medium border transition-colors duration-200 ${
                      seleccionado ? atajo.clasesActivo : atajo.clases
                    }`}
                  >
                    {atajo.texto}
                  </button>
                );
              })}
            </div>
            <textarea
              id="descripcion"
              value={data.descripcion}
              onChange={(e) => setData((prev) => ({ ...prev, descripcion: e.target.value }))}
              className="w-full px-4 py-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none text-base"
              rows={5}
              placeholder="Ejemplo: Los niños han llegado de forma segura al hotel y están descansando."
            />
            <InputError message={errors.descripcion} className="mt-2" />
            <div className="flex justify-between items-center mt-3 text-sm text-gray-500">
              <span>Se enviará por WhatsApp con la ubicación GPS</span>
              <span>{data.descripcion?.length || 0}/500</span>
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
                disabled={processing || !data.descripcion.trim() || !data.url_mapa.trim() || !data.latitud || !data.longitud || padres.length === 0}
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
