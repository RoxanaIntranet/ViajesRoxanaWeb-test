import React, { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import Card from '@/Components/Card';
import { showDelete, showSuccess, showError } from '../../utils/swal';

const selectClass =
  'w-full text-sm py-1.5 px-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500';

const SubgrupoSelect = ({ inscripcion, onChange, updatingId, compact = false }) => {
  const subgrupos = inscripcion.grupo?.subgrupos || [];
  const isUpdating = updatingId === inscripcion.id;

  if (subgrupos.length === 0) {
    return <span className="text-xs text-gray-400">Sin subgrupos</span>;
  }

  return (
    <select
      value={inscripcion.subgrupo_id || ''}
      onChange={(e) => onChange(inscripcion, e.target.value)}
      disabled={isUpdating}
      className={`${selectClass} ${compact ? 'max-w-[180px]' : 'min-w-[160px] max-w-[220px]'} ${isUpdating ? 'opacity-60 cursor-wait' : ''}`}
      title="Cambiar subgrupo"
    >
      {subgrupos.map((subgrupo) => (
        <option
          key={subgrupo.id}
          value={subgrupo.id}
          disabled={!subgrupo.activo && subgrupo.id !== inscripcion.subgrupo_id}
        >
          {subgrupo.nombre} ({subgrupo.inscripciones_count}/{subgrupo.capacidad_maxima})
          {!subgrupo.activo ? ' — inactivo' : ''}
        </option>
      ))}
    </select>
  );
};

export default function Index({ inscripciones, filters, filterOptions = {} }) {
  const { paquetes = [], grupos = [], subgrupos = [] } = filterOptions;

  const [search, setSearch] = useState(filters.search || '');
  const [filterPaquete, setFilterPaquete] = useState(filters.paquete_id || '');
  const [filterGrupo, setFilterGrupo] = useState(filters.grupo_id || '');
  const [filterSubgrupo, setFilterSubgrupo] = useState(filters.subgrupo_id || '');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    setSearch(filters.search || '');
    setFilterPaquete(filters.paquete_id ? String(filters.paquete_id) : '');
    setFilterGrupo(filters.grupo_id ? String(filters.grupo_id) : '');
    setFilterSubgrupo(filters.subgrupo_id ? String(filters.subgrupo_id) : '');
  }, [filters]);

  const buildFilterParams = (overrides = {}) => {
    const params = {
      search: overrides.search ?? search,
      paquete_id: overrides.paquete_id ?? filterPaquete,
      grupo_id: overrides.grupo_id ?? filterGrupo,
      subgrupo_id: overrides.subgrupo_id ?? filterSubgrupo,
    };

    Object.keys(params).forEach((key) => {
      if (!params[key]) delete params[key];
    });

    return params;
  };

  const applyFilters = (overrides = {}) => {
    router.get(route('inscripciones.index'), buildFilterParams(overrides), {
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
    setFilterPaquete('');
    setFilterGrupo('');
    setFilterSubgrupo('');
    router.get(route('inscripciones.index'), {}, {
      preserveState: true,
      replace: true,
    });
  };

  const hasActiveFilters = search || filterPaquete || filterGrupo || filterSubgrupo;

  const handlePaqueteFilterChange = (e) => {
    const value = e.target.value;
    setFilterPaquete(value);
    setFilterGrupo('');
    setFilterSubgrupo('');
    applyFilters({ paquete_id: value, grupo_id: '', subgrupo_id: '' });
  };

  const handleGrupoFilterChange = (e) => {
    const value = e.target.value;
    setFilterGrupo(value);
    setFilterSubgrupo('');
    applyFilters({ grupo_id: value, subgrupo_id: '' });
  };

  const handleSubgrupoFilterChange = (e) => {
    const value = e.target.value;
    setFilterSubgrupo(value);
    applyFilters({ subgrupo_id: value });
  };

  const handleSubgrupoChange = (inscripcion, subgrupoId) => {
    if (String(subgrupoId) === String(inscripcion.subgrupo_id)) return;

    setUpdatingId(inscripcion.id);
    router.patch(route('inscripciones.update-subgrupo', inscripcion.id), {
      subgrupo_id: subgrupoId,
    }, {
      preserveScroll: true,
      onError: (errors) => {
        showError('Error', errors.subgrupo_id || 'No se pudo cambiar el subgrupo.');
      },
      onFinish: () => setUpdatingId(null),
    });
  };

  const confirmDelete = async (inscripcion) => {
    const result = await showDelete(
      `¿Eliminar inscripción de "${inscripcion.hijo.nombres}"?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('inscripciones.destroy', inscripcion.id), {
        onSuccess: () => {
          showSuccess('¡Eliminada!', 'La inscripción ha sido eliminada exitosamente.');
        },
        onError: () => {
          showError('Error', 'No se pudo eliminar la inscripción. Intenta nuevamente.');
        },
      });
    }
  };

  return (
    <AuthenticatedLayout>
      <Head title="Inscripciones" />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-screen-xl mx-auto">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">Gestión de Inscripciones</h2>
            <Link href={route('inscripciones.create')} className="w-full sm:w-auto">
              <PrimaryButton size="lg" className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Crear Nueva Inscripción
              </PrimaryButton>
            </Link>
          </div>

          <Card className="overflow-hidden">
            <div>
              {/* Filtros compactos */}
              <form onSubmit={handleSearch} className="mb-5 sm:mb-6">
                <div className="flex flex-wrap items-end gap-2 sm:gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="w-full sm:flex-1 sm:min-w-[180px]">
                    <label className="block text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Buscar</label>
                    <TextInput
                      type="text"
                      placeholder="Hijo, paquete, grupo..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full text-sm py-1.5 px-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 placeholder-gray-400"
                    />
                  </div>

                  <div className="w-[calc(50%-4px)] sm:w-auto sm:min-w-[130px]">
                    <label className="block text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Paquete</label>
                    <select
                      value={filterPaquete}
                      onChange={handlePaqueteFilterChange}
                      className={selectClass}
                    >
                      <option value="">Todos</option>
                      {paquetes.map((paquete) => (
                        <option key={paquete.id} value={paquete.id}>{paquete.nombre}</option>
                      ))}
                    </select>
                  </div>

                  <div className="w-[calc(50%-4px)] sm:w-auto sm:min-w-[130px]">
                    <label className="block text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Grupo</label>
                    <select
                      value={filterGrupo}
                      onChange={handleGrupoFilterChange}
                      disabled={!filterPaquete}
                      className={`${selectClass} disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed`}
                    >
                      <option value="">{filterPaquete ? 'Todos' : '— Paquete primero —'}</option>
                      {grupos.map((grupo) => (
                        <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>
                      ))}
                    </select>
                  </div>

                  <div className="w-[calc(50%-4px)] sm:w-auto sm:min-w-[130px]">
                    <label className="block text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Subgrupo</label>
                    <select
                      value={filterSubgrupo}
                      onChange={handleSubgrupoFilterChange}
                      disabled={!filterGrupo}
                      className={`${selectClass} disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed`}
                    >
                      <option value="">{filterGrupo ? 'Todos' : '— Grupo primero —'}</option>
                      {subgrupos.map((subgrupo) => (
                        <option key={subgrupo.id} value={subgrupo.id}>{subgrupo.nombre}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto">
                    <PrimaryButton
                      type="submit"
                      className="flex-1 sm:flex-none gap-1.5 text-sm bg-red-600 hover:bg-red-700 focus:ring-red-500 px-3 py-1.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Buscar
                    </PrimaryButton>
                    {hasActiveFilters && (
                      <SecondaryButton
                        type="button"
                        onClick={clearFilters}
                        className="flex-1 sm:flex-none gap-1.5 text-sm px-3 py-1.5"
                      >
                        Limpiar
                      </SecondaryButton>
                    )}
                  </div>
                </div>
              </form>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3 mb-4">
                {inscripciones.data.length > 0 ? (
                  inscripciones.data.map((inscripcion) => (
                    <div key={inscripcion.id} className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                      <div className="font-medium text-gray-900 text-sm">{inscripcion.hijo.nombres}</div>
                      <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-gray-600">
                        <div><span className="text-gray-400">Paquete:</span> {inscripcion.paquete.nombre}</div>
                        <div><span className="text-gray-400">Grupo:</span> {inscripcion.grupo.nombre}</div>
                        <div><span className="text-gray-400">Usuario:</span> {inscripcion.user.name}</div>
                      </div>
                      <div className="mt-2">
                        <label className="block text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Subgrupo</label>
                        <SubgrupoSelect
                          inscripcion={inscripcion}
                          onChange={handleSubgrupoChange}
                          updatingId={updatingId}
                          compact
                        />
                      </div>
                      <div className="mt-3 flex justify-end gap-2">
                        <Link
                          href={route('inscripciones.edit', inscripcion.id)}
                          className="inline-flex items-center justify-center w-8 h-8 text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Editar"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </Link>
                        <button
                          onClick={() => confirmDelete(inscripcion)}
                          className="inline-flex items-center justify-center w-8 h-8 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Eliminar"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-gray-500 text-sm">
                    {hasActiveFilters ? 'No se encontraron inscripciones con esos filtros.' : 'No hay inscripciones registradas.'}
                  </div>
                )}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hijo</th>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paquete</th>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grupo</th>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subgrupo</th>
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Apoderado</th>
                      <th className="px-4 py-2.5 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {inscripciones.data.length > 0 ? (
                      inscripciones.data.map((inscripcion) => (
                        <tr key={inscripcion.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{inscripcion.hijo.nombres}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{inscripcion.paquete.nombre}</div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm text-gray-700 truncate max-w-[160px]">{inscripcion.grupo.nombre}</p>
                          </td>
                          <td className="px-4 py-3">
                            <SubgrupoSelect
                              inscripcion={inscripcion}
                              onChange={handleSubgrupoChange}
                              updatingId={updatingId}
                            />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{inscripcion.user.name}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Link
                                href={route('inscripciones.edit', inscripcion.id)}
                                className="inline-flex items-center justify-center w-8 h-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                                title="Editar inscripción"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </Link>

                              <button
                                onClick={() => confirmDelete(inscripcion)}
                                className="inline-flex items-center justify-center w-8 h-8 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200"
                                title="Eliminar inscripción"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-500">
                            <svg className="w-4 h-4 mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <p className="text-lg font-medium mb-1">
                              {hasActiveFilters ? 'No se encontraron inscripciones' : 'No hay inscripciones registradas'}
                            </p>
                            <p className="text-sm">
                              {hasActiveFilters ? 'Prueba con otros filtros o términos de búsqueda.' : 'Comienza creando tu primera inscripción.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {inscripciones.links && inscripciones.links.length > 3 && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="text-xs sm:text-sm text-gray-700">
                    Mostrando <span className="font-medium">{inscripciones.from}</span> a <span className="font-medium">{inscripciones.to}</span> de <span className="font-medium">{inscripciones.total}</span> resultados
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {inscripciones.links.map((link, index) => {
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
                              ? 'bg-red-600 text-white border-red-600 shadow-sm'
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
    </AuthenticatedLayout>
  );
}
