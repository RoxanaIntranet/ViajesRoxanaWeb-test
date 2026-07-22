import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';

function formatPaqueteLabel(paquete) {
  return `${paquete.nombre} - ${paquete.destino}`;
}

export default function Create({ paquetes, doctores = [] }) {
  const [documentos, setDocumentos] = useState([]);
  const paqueteTypeaheadRef = useRef(null);
  const [paqueteQuery, setPaqueteQuery] = useState('');
  const [paqueteOpen, setPaqueteOpen] = useState(false);

  const { data, setData, post, processing, errors, reset } = useForm({
    paquete_id: '',
    doctor_id: '',
    nombre: '',
    codigo_vuelo: '',
    aerolinea: '',
    fecha_inicio: '',
    fecha_fin: '',
    capacidad: '',
    activo: true,
    documentos_links: [],
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setData('documentos_links', documentos);
    post(route('grupos.store'), {
      onSuccess: () => {
        reset();
        setDocumentos([]);
      },
    });
  };

  const handleAddDocumento = () => {
    const newDocumento = { titulo: '', url: '' };
    const updatedDocumentos = [...documentos, newDocumento];
    setDocumentos(updatedDocumentos);
    setData('documentos_links', updatedDocumentos);
  };

  const handleRemoveDocumento = (index) => {
    const updatedDocumentos = documentos.filter((_, i) => i !== index);
    setDocumentos(updatedDocumentos);
    setData('documentos_links', updatedDocumentos);
  };

  const handleDocumentoChange = (index, field, value) => {
    const updatedDocumentos = [...documentos];
    updatedDocumentos[index][field] = value;
    setDocumentos(updatedDocumentos);
    setData('documentos_links', updatedDocumentos);
  };

  const selectedPaquete = paquetes.find((paquete) => String(paquete.id) === String(data.paquete_id));

  useEffect(() => {
    if (selectedPaquete) {
      setPaqueteQuery(formatPaqueteLabel(selectedPaquete));
    }
  }, [selectedPaquete?.id, selectedPaquete?.nombre, selectedPaquete?.destino]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (paqueteTypeaheadRef.current && !paqueteTypeaheadRef.current.contains(event.target)) {
        setPaqueteOpen(false);
        if (selectedPaquete) {
          setPaqueteQuery(formatPaqueteLabel(selectedPaquete));
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedPaquete]);

  const filteredPaquetes = paquetes
    .filter((paquete) => {
      const term = paqueteQuery.trim().toLowerCase();
      if (!term) return true;

      return (
        paquete.nombre?.toLowerCase().includes(term) ||
        paquete.destino?.toLowerCase().includes(term)
      );
    })
    .slice(0, 12);

  const handlePaqueteSelect = (paquete) => {
    setData('paquete_id', paquete.id);
    setPaqueteQuery(formatPaqueteLabel(paquete));
    setPaqueteOpen(false);
  };

  const handlePaqueteQueryChange = (event) => {
    const nextQuery = event.target.value;
    setPaqueteQuery(nextQuery);
    setPaqueteOpen(true);

    if (selectedPaquete && nextQuery !== formatPaqueteLabel(selectedPaquete)) {
      setData('paquete_id', '');
    }
  };

  return (
    <AuthenticatedLayout
      header={
        <div className="w-full flex justify-between items-center">
          <div className="flex items-center gap-3" id="crear-grupo">
            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Crear Nuevo Grupo</h2>
          </div>

          <div id="volver-grupos">
            <Link href={route('grupos.index')}>
              <SecondaryButton className="border-gray-300 hover:bg-gray-50 text-gray-700">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Volver a Grupos
              </SecondaryButton>
            </Link>
          </div>
        </div>
      }
    >
      <Head title="Crear Grupo" />

      <div className="py-8">
        <div className="mx-auto max-w-4xl sm:px-6 lg:px-8">
          <div className="overflow-hidden bg-white shadow-lg sm:rounded-xl border border-gray-100">
            <div className="p-8">
              {/* ÚNICO FORM QUE ENVUELVE TODO */}
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Información del Grupo */}
                <div className="bg-gradient-to-br from-red-50 to-rose-50 p-6 rounded-xl border border-red-100">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900">Información del Grupo</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Paquete */}
                    <div ref={paqueteTypeaheadRef} className="relative">
                      <InputLabel htmlFor="paquete_id" value="Paquete" />
                      <input
                        id="paquete_id"
                        type="hidden"
                        value={data.paquete_id || ''}
                        required
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                      <TextInput
                        type="text"
                        value={paqueteQuery}
                        onChange={handlePaqueteQueryChange}
                        onFocus={() => setPaqueteOpen(true)}
                        placeholder="Buscar paquete por nombre o destino..."
                        className="mt-1 block w-full"
                        autoComplete="off"
                      />
                      {paqueteOpen && (
                        <div className="absolute z-20 mt-1 w-full max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
                          {filteredPaquetes.length > 0 ? (
                            filteredPaquetes.map((paquete) => (
                              <button
                                key={paquete.id}
                                type="button"
                                onClick={() => handlePaqueteSelect(paquete)}
                                className="w-full px-3 py-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                              >
                                <p className="text-sm font-medium text-gray-900 truncate">{paquete.nombre}</p>
                                <p className="text-xs text-gray-500 truncate">{paquete.destino}</p>
                              </button>
                            ))
                          ) : (
                            <p className="px-3 py-2 text-sm text-gray-500">No se encontraron paquetes</p>
                          )}
                        </div>
                      )}
                      <InputError message={errors.paquete_id} className="mt-2" />
                    </div>

                    {/* doctores */}
                    <div>
                      <InputLabel htmlFor="doctor_id" value="Doctor" />
                      <select
                        id="doctor_id"
                        value={data.doctor_id}
                        onChange={(e) => setData('doctor_id', e.target.value)}
                        className="mt-1 block w-full border-gray-300 rounded-lg shadow-sm focus:border-red-500 focus:ring-red-500 bg-white"
                      >
                        <option value="">Sin doctor asignado</option>
                        {doctores.map((doctor) => (
                          <option key={doctor.id} value={doctor.id}>
                            {doctor.name} {doctor.email ? `- ${doctor.email}` : ''}
                          </option>
                        ))}
                      </select>
                      <InputError message={errors.doctor_id} className="mt-2" />
                    </div>

                    {/* Nombre */}
                    <div>
                      <InputLabel htmlFor="nombre" value="Nombre del Grupo" />
                      <TextInput
                        id="nombre"
                        type="text"
                        value={data.nombre}
                        onChange={(e) => setData('nombre', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: Grupo Familiar Lima"
                        required
                      />
                      <InputError message={errors.nombre} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="codigo_vuelo" value="Codigo de Vuelo" />
                      <TextInput
                        id="codigo_vuelo"
                        type="text"
                        value={data.codigo_vuelo}
                        onChange={(e) => setData('codigo_vuelo', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: LA1234"
                      />
                      <InputError message={errors.codigo_vuelo} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="aerolinea" value="Aerolinea" />
                      <TextInput
                        id="aerolinea"
                        type="text"
                        value={data.aerolinea}
                        onChange={(e) => setData('aerolinea', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: LATAM"
                      />
                      <InputError message={errors.aerolinea} className="mt-2" />
                    </div>

                    {/* Capacidad */}
                    <div>
                      <InputLabel htmlFor="capacidad" value="Capacidad (personas)" />
                      <TextInput
                        id="capacidad"
                        type="number"
                        min="1"
                        max="1000"
                        value={data.capacidad}
                        onChange={(e) => setData('capacidad', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: 25"
                        required
                      />
                      <InputError message={errors.capacidad} className="mt-2" />
                    </div>

                    {/* Fechas */}
                    <div>
                      <InputLabel htmlFor="fecha_inicio" value="Fecha de Inicio" />
                      <TextInput
                        id="fecha_inicio"
                        type="date"
                        value={data.fecha_inicio}
                        onChange={(e) => setData('fecha_inicio', e.target.value)}
                        className="mt-1 block w-full"
                        required
                      />
                      <InputError message={errors.fecha_inicio} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="fecha_fin" value="Fecha de Fin" />
                      <TextInput
                        id="fecha_fin"
                        type="date"
                        value={data.fecha_fin}
                        onChange={(e) => setData('fecha_fin', e.target.value)}
                        className="mt-1 block w-full"
                        required
                      />
                      <InputError message={errors.fecha_fin} className="mt-2" />
                    </div>

                    {/* Estado */}
                    <div>
                      <InputLabel value="Estado" />
                      <div className="mt-2">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={data.activo}
                            onChange={(e) => setData('activo', e.target.checked)}
                            className="rounded border-gray-300 text-red-600 shadow-sm focus:border-red-500 focus:ring-red-500"
                          />
                          <span className="ml-2 text-sm text-gray-600">Grupo activo</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Documentos para Descargar */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-100">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900">Documentos Necesarios para Descargar</h3>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddDocumento}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Agregar Documento
                    </button>
                  </div>

                  {documentos.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p>No hay documentos agregados. Haz clic en "Agregar Documento" para añadir links de documentos PDF.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {documentos.map((doc, index) => (
                        <div key={index} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                          <div className="flex items-start gap-4">
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <InputLabel htmlFor={`doc_titulo_${index}`} value="Título del Documento" />
                                <TextInput
                                  id={`doc_titulo_${index}`}
                                  type="text"
                                  value={doc.titulo}
                                  onChange={(e) => handleDocumentoChange(index, 'titulo', e.target.value)}
                                  className="mt-1 block w-full"
                                  placeholder="Ej: Documento de Identidad"
                                />
                                <InputError message={errors[`documentos_links.${index}.titulo`]} className="mt-2" />
                              </div>
                              <div>
                                <InputLabel htmlFor={`doc_url_${index}`} value="URL del Documento (PDF)" />
                                <TextInput
                                  id={`doc_url_${index}`}
                                  type="url"
                                  value={doc.url}
                                  onChange={(e) => handleDocumentoChange(index, 'url', e.target.value)}
                                  className="mt-1 block w-full"
                                  placeholder="https://ejemplo.com/documento.pdf"
                                />
                                <InputError message={errors[`documentos_links.${index}.url`]} className="mt-2" />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveDocumento(index)}
                              className="mt-7 p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                              title="Eliminar documento"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Botones de acción */}
                <div className="flex justify-end gap-4 pt-8 border-t border-gray-200">
                  <Link href={route('grupos.index')}>
                    <SecondaryButton
                      type="button"
                      className="px-6 py-3 text-sm font-medium border-gray-300 hover:border-gray-400 hover:bg-gray-50 transition-colors duration-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Cancelar
                    </SecondaryButton>
                  </Link>

                  <PrimaryButton
                    type="submit"
                    disabled={processing}
                    className="px-8 py-3 text-sm font-medium bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 focus:ring-red-500 shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {processing ? (
                      <>
                        <svg
                          className="animate-spin -ml-1 mr-3 h-4 w-4 text-white"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Creando...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Crear Grupo
                      </>
                    )}
                  </PrimaryButton>
                </div>
              </form>
              {/* FIN ÚNICO FORM */}
            </div>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
