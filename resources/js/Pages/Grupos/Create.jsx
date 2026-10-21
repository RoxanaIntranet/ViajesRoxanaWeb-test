import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import GpsDeviceSelect from '@/Components/GpsDeviceSelect';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import DocumentosLinksEditor, { emptyDocumento } from '@/Components/DocumentosLinksEditor';
import { isPdfFile } from '@/utils/documentoIcons';
import { TIPO_VIAJE_OPTIONS } from '@/utils/tipoViaje';
import { optimizePaqueteImage, readFileAsDataUrl } from '@/utils/compressImageToMaxSize';

function formatPaqueteLabel(paquete) {
  return `${paquete.nombre} - ${paquete.destino}`;
}

export default function Create({ paquetes, doctores = [] }) {
  const [documentos, setDocumentos] = useState([]);
  const paqueteTypeaheadRef = useRef(null);
  const [paqueteQuery, setPaqueteQuery] = useState('');
  const [paqueteOpen, setPaqueteOpen] = useState(false);
  const [imagenPreview, setImagenPreview] = useState(null);
  const [processingImage, setProcessingImage] = useState(false);

  const { data, setData, post, processing, errors, reset, transform } = useForm({
    paquete_id: '',
    gps_device_id: '',
    doctor_id: '',
    nombre: '',
    imagen: null,
    codigo_vuelo: '',
    aerolinea: '',
    fecha_inicio: '',
    fecha_fin: '',
    capacidad: '',
    activo: true,
    ver_fichas: true,
    documentos_links: [],
    tipo_viaje: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    if (processingImage || !(data.imagen instanceof File)) {
      return;
    }

    const tienePdfInvalido = documentos.some((doc) => doc.archivo && !isPdfFile(doc.archivo));
    if (tienePdfInvalido) {
      return;
    }

    // transform asegura que documentos_links viaja en este submit:
    // setData es asíncrono (useState) y no alcanzaría a actualizarse antes del post.
    // forceFormData convierte cada File en multipart para que Laravel reciba UploadedFile.
    transform((formData) => ({
      ...formData,
      documentos_links: documentos.map((doc) => ({
        titulo: doc.titulo,
        icono: doc.icono,
        archivo: doc.archivo,
      })),
    }));
    post(route('grupos.store'), {
      forceFormData: true,
      onSuccess: () => {
        reset();
        setDocumentos([]);
        setImagenPreview(null);
      },
    });
  };

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = '';
    if (!file) return;
    setProcessingImage(true);
    try {
      const optimized = await optimizePaqueteImage(file);
      setData('imagen', optimized);
      setImagenPreview(await readFileAsDataUrl(optimized));
    } catch {
      setData('imagen', null);
      setImagenPreview(null);
    } finally {
      setProcessingImage(false);
    }
  };

  const handleAddDocumento = () => {
    const updatedDocumentos = [...documentos, emptyDocumento()];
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
          <GpsDeviceSelect value={data.gps_device_id} onChange={value => setData('gps_device_id', value)} error={errors.gps_device_id} />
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
                      <InputLabel htmlFor="imagen" value="Imagen del grupo" />
                      <input id="imagen" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleImageChange} disabled={processingImage} required className="mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm" />
                      <p className="mt-1 text-xs text-gray-500">Esta imagen aparecerá en el inicio de los padres.</p>
                      {processingImage && <p className="mt-1 text-xs text-amber-700">Preparando imagen…</p>}
                      {imagenPreview && <img src={imagenPreview} alt="Vista previa del grupo" className="mt-3 h-32 w-full rounded-xl border border-gray-200 object-cover" />}
                      <InputError message={errors.imagen} className="mt-2" />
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

                    {/* Tipo de viaje */}
                    <div>
                      <InputLabel htmlFor="tipo_viaje" value="Tipo de viaje" />
                      <select
                        id="tipo_viaje"
                        value={data.tipo_viaje}
                        onChange={(e) => setData('tipo_viaje', e.target.value)}
                        className="mt-1 block w-full border-gray-300 rounded-lg shadow-sm focus:border-red-500 focus:ring-red-500 bg-white"
                        required
                      >
                        <option value="">Selecciona una opción</option>
                        {TIPO_VIAJE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <InputError message={errors.tipo_viaje} className="mt-2" />
                    </div>

                    {/* Estado y fichas */}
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

                    <div>
                      <InputLabel value="Acceso a fichas" />
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setData('ver_fichas', !data.ver_fichas)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 ${
                            data.ver_fichas ? 'bg-green-600' : 'bg-gray-200'
                          }`}
                          title={`${data.ver_fichas ? 'Desactivar' : 'Activar'} fichas médicas y nutricionales`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              data.ver_fichas ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className={`text-sm ${data.ver_fichas ? 'text-green-700' : 'text-gray-600'}`}>
                          {data.ver_fichas ? 'Mostrar fichas médicas y nutricionales' : 'Ocultar fichas médicas y nutricionales'}
                        </span>
                      </div>
                      <InputError message={errors.ver_fichas} className="mt-2" />
                    </div>
                  </div>
                </div>

                <DocumentosLinksEditor
                  documentos={documentos}
                  errors={errors}
                  onAdd={handleAddDocumento}
                  onRemove={handleRemoveDocumento}
                  onChange={handleDocumentoChange}
                />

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
                    disabled={processing || processingImage}
                    className="px-8 py-3 text-sm font-medium bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 focus:ring-red-500 shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {processing || processingImage ? (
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
