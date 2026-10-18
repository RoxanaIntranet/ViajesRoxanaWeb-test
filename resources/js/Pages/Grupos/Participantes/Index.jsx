import React, { useEffect, useState, useRef } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import Modal from '@/Components/Modal';
import Card from '@/Components/Card';
import { formatDateSafe } from '@/utils/dateUtils';
import { showDelete, showError, showSuccess, showWarning } from '@/utils/swal';
import { TIPO_VIAJE_FULL_DAY } from '@/utils/tipoViaje';


const selectClass =
  'w-full text-sm py-2 px-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500';

const emptyForm = {
  doc_tipo: 'DNI',
  doc_numero: '',
  nombres: '',
  fecha_nacimiento: '',
  grado: '',
  seccion: '',
  genero: '',
  pasaporte: '',
};

const generoLabel = {
  masculino: 'Masculino',
  femenino: 'Femenino',
  otro: 'Otro',
};

const estadoBadgeClass = {
  pendiente: 'bg-amber-100 text-amber-800 border-amber-200',
  vinculado: 'bg-green-100 text-green-800 border-green-200',
  cancelado: 'bg-gray-100 text-gray-700 border-gray-200',
};

const estadoLabel = {
  pendiente: 'Pendiente',
  vinculado: 'Vinculado',
  cancelado: 'Cancelado',
};

export default function Index({ grupo, participantes, stats, filters, estadoOptions = [] }) {
  const esFullDay = grupo.tipo_viaje === TIPO_VIAJE_FULL_DAY;
  const [search, setSearch] = useState(filters.search || '');
  const [estado, setEstado] = useState(filters.estado || '');
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingParticipante, setEditingParticipante] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isAutoAssigning, setIsAutoAssigning] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const fileInputRef = useRef(null);

  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(emptyForm);

  useEffect(() => {
    setSearch(filters.search || '');
    setEstado(filters.estado || '');
  }, [filters]);

  const applyFilters = (overrides = {}) => {
    const params = {
      search: overrides.search ?? search,
      estado: overrides.estado ?? estado,
    };

    Object.keys(params).forEach((key) => {
      if (!params[key]) delete params[key];
    });

    router.get(route('grupos.participantes.index', grupo.id), params, {
      preserveState: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    applyFilters();
  };

  const clearFilters = () => {
    setSearch('');
    setEstado('');
    router.get(route('grupos.participantes.index', grupo.id), {}, {
      preserveState: true,
      replace: true,
    });
  };

  const openCreateModal = () => {
    setEditingParticipante(null);
    reset();
    clearErrors();
    setShowFormModal(true);
  };

  const openEditModal = (participante) => {
    setEditingParticipante(participante);
    setData({
      doc_tipo: participante.doc_tipo || 'DNI',
      doc_numero: participante.doc_numero || '',
      nombres: participante.nombres || '',
      fecha_nacimiento: participante.fecha_nacimiento || '',
      grado: participante.grado || '',
      seccion: participante.seccion || '',
      genero: participante.genero || '',
      pasaporte: participante.pasaporte || '',
    });
    clearErrors();
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    setEditingParticipante(null);
    reset();
    clearErrors();
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const options = {
      preserveScroll: true,
      onSuccess: () => {
        showSuccess(
          editingParticipante ? 'Actualizado' : 'Registrado',
          editingParticipante
            ? 'El participante pre-inscrito fue actualizado.'
            : 'El participante pre-inscrito fue agregado a la lista.'
        );
        closeFormModal();
      },
      onError: () => {
        showError('Error', 'Revisa los datos del formulario e intenta nuevamente.');
      },
    };

    if (editingParticipante) {
      put(route('grupos.participantes.update', [grupo.id, editingParticipante.id]), options);
      return;
    }

    post(route('grupos.participantes.store', grupo.id), options);
  };

  const confirmDelete = async (participante) => {
    const result = await showDelete(
      `¿Eliminar a "${participante.nombres}" de la lista?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('grupos.participantes.destroy', [grupo.id, participante.id]), {
        preserveScroll: true,
        onSuccess: () => showSuccess('Eliminado', 'Participante eliminado de la lista.'),
        onError: () => showError('Error', 'No se pudo eliminar el participante.'),
      });
    }
  };
const handleImportClick = () => {
    // Esto hace "clic" en el input oculto por nosotros
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsImporting(true);

    // Usamos el router de Inertia para enviar el archivo directo al backend
    router.post(route('importar.alumnos'), {
      archivo: file,
      grupo_id: grupo.id // ¡Aquí le mandamos el ID del grupo actual!
    }, {
      forceFormData: true, // Obligatorio para subir archivos
      preserveScroll: true,
      onSuccess: () => {
        showSuccess('¡Éxito!', 'Los alumnos del Excel han sido preinscritos al grupo.');
      },
      onError: (errors) => {
        showError('Error de importación', errors.archivo || 'Verifica que el Excel tenga el formato correcto.');
      },
      onFinish: () => {
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = ''; // Limpiamos el input
      }
    });
  };

  const handleAutoAssign = () => {
    setIsAutoAssigning(true);

    router.post(route('grupos.participantes.auto-asignar-pulseras', grupo.id), {}, {
      preserveScroll: true,
      onSuccess: (page) => {
        const flash = page.props.flash;

        if (flash?.error) {
          showError('No se pudo completar la asignación', flash.error);
          return;
        }

        showSuccess(
          'Pulseras asignadas',
          flash?.success || 'Las pulseras NFC fueron vinculadas correctamente.'
        );
      },
      onError: () => {
        showError('Error', 'No se pudieron asignar las pulseras NFC. Inténtelo nuevamente.');
      },
      onFinish: () => setIsAutoAssigning(false),
    });
  };

  const handleDeleteAll = async () => {
    const result = await showDelete(
      '¿Eliminar todos los participantes?',
      'Se eliminarán todos los pre-inscritos de este grupo. Esta acción no se puede deshacer.'
    );

    if (!result.isConfirmed) return;

    setIsDeletingAll(true);

    router.delete(route('grupos.participantes.destroy-all', grupo.id), {
      preserveScroll: true,
      onSuccess: (page) => {
        const flash = page.props.flash;

        if (flash?.error) {
          showError('No se pudieron eliminar', flash.error);
          return;
        }

        showSuccess(
          'Participantes eliminados',
          flash?.success || 'Los participantes fueron eliminados correctamente.'
        );
      },
      onError: () => {
        showError('Error', 'No se pudieron eliminar los participantes. Inténtelo nuevamente.');
      },
      onFinish: () => setIsDeletingAll(false),
    });
  };

  return (
    <AuthenticatedLayout>
      <Head title={`Pre-inscritos — ${grupo.nombre}`} />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-screen-xl mx-auto space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Link
                href={route('grupos.index')}
                className="inline-flex items-center text-sm text-gray-500 hover:text-red-600 mb-2"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Volver a Grupos
              </Link>
              <h2 className="text-xl sm:text-2xl font-bold text-red-600">Lista de pre-inscritos</h2>
              <p className="text-sm text-gray-600 mt-1">
                {grupo.nombre}
                {grupo.paquete?.nombre ? ` · ${grupo.paquete.nombre}` : ''}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
             <SecondaryButton
                type="button"
                onClick={handleImportClick}
                disabled={isImporting}
                className="w-full sm:w-auto gap-2 justify-center"
              >
                {isImporting ? (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                )}
                {isImporting ? 'Importando...' : 'Importar Excel/CSV'}
              </SecondaryButton>

              {/* El input real que hace el trabajo pero está oculto */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".xlsx, .xls, .csv"
                className="hidden"
              />
              <SecondaryButton
                type="button"
                onClick={handleAutoAssign}
                disabled={isAutoAssigning}
                className="w-full sm:w-auto gap-2 justify-center"
              >
                {isAutoAssigning ? 'Asignando...' : 'Auto-asignar pulseras'}
              </SecondaryButton>
              <SecondaryButton
                type="button"
                onClick={handleDeleteAll}
                disabled={isDeletingAll || stats.total === 0}
                className="w-full sm:w-auto justify-center border-red-300 text-red-700 hover:bg-red-50"
              >
                {isDeletingAll ? 'Eliminando...' : 'Eliminar todos'}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={openCreateModal}
                className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 justify-center"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar participante
              </PrimaryButton>
            </div>
          </div>

          {/* <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total', value: stats.total, className: 'text-gray-900' },
              { label: 'Pendientes', value: stats.pendientes, className: 'text-amber-700' },
              { label: 'Vinculados', value: stats.vinculados, className: 'text-green-700' },
              { label: 'Cancelados', value: stats.cancelados, className: 'text-gray-600' },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <div className="text-xs uppercase tracking-wide text-gray-500">{item.label}</div>
                <div className={`text-2xl font-bold mt-1 ${item.className}`}>{item.value}</div>
              </Card>
            ))}
          </div> */}

          <Card className="overflow-hidden">
            <div className="px-4 sm:px-6 py-5">
              <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-[1fr_180px_auto] gap-3 items-end mb-5">
                <div>
                  <TextInput
                    type="text"
                    placeholder="Buscar por nombre, documento, grado o sección..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full"
                  />
                </div>
                <div>
                  <select
                    value={estado}
                    onChange={(e) => {
                      setEstado(e.target.value);
                      applyFilters({ estado: e.target.value });
                    }}
                    className={selectClass}
                  >
                    <option value="">Todos los estados</option>
                    {estadoOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <PrimaryButton type="submit" className="bg-red-600 hover:bg-red-700">
                    Buscar
                  </PrimaryButton>
                  {(search || estado) && (
                    <SecondaryButton type="button" onClick={clearFilters}>
                      Limpiar
                    </SecondaryButton>
                  )}
                </div>
              </form>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Participante</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Documento</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nacimiento</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Grado / Sección</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Género</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pasaporte</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {participantes.data.length > 0 ? (
                      participantes.data.map((participante) => (
                        <tr key={participante.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-900">{participante.nombres}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            <div>{participante.doc_tipo}</div>
                            <div className="text-gray-500">{participante.doc_numero}</div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {formatDateSafe(participante.fecha_nacimiento) || '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {participante.grado || participante.seccion
                              ? [participante.grado, participante.seccion].filter(Boolean).join(' / ')
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {generoLabel[participante.genero] || '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {participante.pasaporte || '—'}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                                estadoBadgeClass[participante.estado] || estadoBadgeClass.pendiente
                              }`}
                            >
                              {estadoLabel[participante.estado] || participante.estado}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-2">
                              {participante.estado === 'pendiente' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(participante)}
                                    className="inline-flex items-center justify-center w-9 h-9 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg"
                                    title="Editar"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => confirmDelete(participante)}
                                    className="inline-flex items-center justify-center w-9 h-9 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg"
                                    title="Eliminar"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                          <p className="font-medium mb-1">No hay participantes pre-inscritos</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {participantes.links && participantes.links.length > 3 && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="text-xs sm:text-sm text-gray-700">
                    Mostrando {participantes.from} a {participantes.to} de {participantes.total} resultados
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {participantes.links.map((link, index) => {
                      if (link.url === null) {
                        return (
                          <span
                            key={index}
                            className="px-3 py-2 text-sm text-gray-400 cursor-not-allowed"
                            dangerouslySetInnerHTML={{ __html: link.label }}
                          />
                        );
                      }

                      return (
                        <Link
                          key={index}
                          href={link.url}
                          className={`px-3 py-2 text-sm border rounded-lg transition-all duration-200 ${
                            link.active
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white text-gray-700 border-gray-300 hover:bg-red-50 hover:border-red-300'
                          }`}
                          dangerouslySetInnerHTML={{ __html: link.label }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal show={showFormModal} onClose={closeFormModal} maxWidth="2xl">
        <form onSubmit={handleSubmit} className="p-6 bg-white">
          <h3 className="text-lg font-semibold text-gray-900 mb-1">
            {editingParticipante ? 'Editar participante' : 'Agregar participante pre-inscrito'}
          </h3>
        

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <InputLabel htmlFor="nombres" value="Nombres completos *" />
              <TextInput
                id="nombres"
                value={data.nombres}
                onChange={(e) => setData('nombres', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.nombres} className="mt-1" />
            </div>

            <div>
              <InputLabel
                htmlFor="fecha_nacimiento"
                value={esFullDay ? 'Fecha de nacimiento' : 'Fecha de nacimiento *'}
              />
              <TextInput
                id="fecha_nacimiento"
                type="date"
                value={data.fecha_nacimiento}
                onChange={(e) => setData('fecha_nacimiento', e.target.value)}
                className="mt-1 block w-full"
                required={!esFullDay}
              />
              {esFullDay && (
                <p className="mt-1 text-xs text-gray-500">
                  Opcional en viajes full day: el padre puede vincular solo con el documento.
                </p>
              )}
              <InputError message={errors.fecha_nacimiento} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="doc_tipo" value="Tipo de documento *" />
              <select
                id="doc_tipo"
                value={data.doc_tipo}
                onChange={(e) => setData('doc_tipo', e.target.value)}
                className={`mt-1 ${selectClass}`}
              >
                <option value="DNI">DNI</option>
                <option value="carnet_extranjeria">Carnet de extranjería</option>
                <option value="pasaporte">Pasaporte</option>
              </select>
              <InputError message={errors.doc_tipo} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="doc_numero" value="Número de documento *" />
              <TextInput
                id="doc_numero"
                value={data.doc_numero}
                onChange={(e) => setData('doc_numero', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.doc_numero} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="grado" value="Grado" />
              <TextInput
                id="grado"
                value={data.grado}
                onChange={(e) => setData('grado', e.target.value)}
                className="mt-1 block w-full"
                placeholder="Ej. 5to"
              />
              <InputError message={errors.grado} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="seccion" value="Sección" />
              <TextInput
                id="seccion"
                value={data.seccion}
                onChange={(e) => setData('seccion', e.target.value)}
                className="mt-1 block w-full"
                placeholder="Ej. A"
              />
              <InputError message={errors.seccion} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="genero" value="Género" />
              <select
                id="genero"
                value={data.genero}
                onChange={(e) => setData('genero', e.target.value)}
                className={`mt-1 ${selectClass}`}
              >
                <option value="">Seleccionar</option>
                <option value="masculino">Masculino</option>
                <option value="femenino">Femenino</option>
                <option value="otro">Otro</option>
              </select>
              <InputError message={errors.genero} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="pasaporte" value="Pasaporte" />
              <TextInput
                id="pasaporte"
                value={data.pasaporte}
                onChange={(e) => setData('pasaporte', e.target.value)}
                className="mt-1 block w-full"
              />
              <InputError message={errors.pasaporte} className="mt-1" />
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <SecondaryButton type="button" onClick={closeFormModal}>
              Cancelar
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={processing} className="bg-red-600 hover:bg-red-700">
              {editingParticipante ? 'Guardar cambios' : 'Agregar a la lista'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
