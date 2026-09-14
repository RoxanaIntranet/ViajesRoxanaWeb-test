import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import DangerButton from '@/Components/DangerButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import Modal from '@/Components/Modal';
import Card from '@/Components/Card';
import { formatDateSafe, formatDateRange } from '@/utils/dateUtils';
import { showSuccess, showError } from '../../utils/swal';
import { tipoViajeLabel } from '@/utils/tipoViaje';

export default function Index({ grupos, filters = {} }) {
  const [search, setSearch] = useState(filters?.search || '');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [grupoToDelete, setGrupoToDelete] = useState(null);

  const handleSearch = (e) => {
    e.preventDefault();
    router.get(route('grupos.index'), { search }, {
      preserveState: true,
      replace: true
    });
  };

  const clearSearch = () => {
    setSearch('');
    router.get(route('grupos.index'), {}, {
      preserveState: true,
      replace: true
    });
  };

  const confirmDelete = (grupo) => {
    setGrupoToDelete(grupo);
    setShowDeleteModal(true);
  };

  const deleteGrupo = () => {
    if (grupoToDelete) {
      router.delete(route('grupos.destroy', grupoToDelete.id), {
        onSuccess: () => {
          setShowDeleteModal(false);
          setGrupoToDelete(null);
        }
      });
    }
  };

  const getStatusBadge = (activo) => {
    return activo ? (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
        <span className="inline-flex h-2 w-2 rounded-full bg-green-500 mr-2"></span>
        Activo
      </span>
    ) : (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
        <span className="inline-flex h-2 w-2 rounded-full bg-red-500 mr-2"></span>
        Inactivo
      </span>
    );
  };

  const handleToggleVerFichas = (grupo) => {
    const nuevoValor = !grupo.ver_fichas;

    router.patch(
      route('grupos.toggle-ver-fichas', grupo.id),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['grupos'],
        onSuccess: () => {
          showSuccess(
            'Actualizado!',
            `${nuevoValor ? 'Activado' : 'Desactivado'} el acceso a fichas para ${grupo.nombre}`
          );
        },
        onError: () => {
          showError('Error', 'No se pudo actualizar el acceso a fichas. Intenta nuevamente.');
        },
      }
    );
  };

  const ItinerarioButton = ({ grupo, withLabel = false }) => (
    <Link
      href={route('grupos.itinerario.index', grupo.id)}
      className={`inline-flex items-center justify-center rounded-lg text-teal-700 hover:text-teal-800 hover:bg-teal-50 transition-colors ${
        withLabel ? 'h-10 px-3' : 'w-9 h-9'
      }`}
      title="Itinerario"
      aria-label="Itinerario"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {withLabel && <span className="ml-1.5 text-sm font-medium">Itinerario</span>}
    </Link>
  );

  const VerFichasToggle = ({ grupo }) => (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => handleToggleVerFichas(grupo)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 ${
          grupo.ver_fichas ? 'bg-green-600' : 'bg-gray-200'
        }`}
        title={`${grupo.ver_fichas ? 'Desactivar' : 'Activar'} fichas médicas y nutricionales`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            grupo.ver_fichas ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
      <span className={`text-xs font-medium ${grupo.ver_fichas ? 'text-green-600' : 'text-red-600'}`}>
        {grupo.ver_fichas ? 'Activas' : 'Ocultas'}
      </span>
    </div>
  );

  return (
    <AuthenticatedLayout>
      <Head title="Grupos" />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-screen-xl mx-auto">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">Gestión de Grupos</h2>
            <Link href={route('grupos.create')} className="w-full sm:w-auto">
              <PrimaryButton size="lg" className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Crear Nuevo Grupo
              </PrimaryButton>
            </Link>
          </div>

          <Card className="overflow-hidden">
            <div className="px-4 sm:px-6 md:px-8 py-5 sm:py-6 md:py-8">
              {/* Search bar */}
              <div className="mb-5 sm:mb-8">
                <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 sm:gap-4 items-end">
                  <div>
                    <TextInput
                      type="text"
                      placeholder="Buscar por nombre de grupo, encargado o paquete..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400"
                    />
                  </div>
                  <div className="flex w-full sm:w-auto gap-2 sm:gap-3">
                    <PrimaryButton
                      type="submit"
                      className="flex-1 sm:flex-none gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500 px-4 sm:px-6 py-3"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Buscar
                    </PrimaryButton>
                    {search && (
                      <SecondaryButton
                        type="button"
                        onClick={clearSearch}
                        className="flex-1 sm:flex-none gap-2 px-4 sm:px-6 py-3"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        Limpiar
                      </SecondaryButton>
                    )}
                  </div>
                </form>
              </div>

              {/* ======= Mobile list (cards) ======= */}
              <div className="md:hidden">
                {grupos.data.length > 0 ? (
                  <ul className="space-y-3">
                    {grupos.data.map((grupo) => (
                      <li key={grupo.id}>
                        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          {/* Top row */}
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-gray-900">{grupo.nombre}</div>
                              <div className="text-xs text-gray-500">{grupo.codigo}</div>
                            </div>
                            {getStatusBadge(grupo.activo)}
                          </div>

                          {/* Paquete / Fechas */}
                          <div className="mt-3 grid grid-cols-1 gap-2">
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Paquete</span>
                              <span className="font-medium text-gray-900">{grupo.paquete?.nombre || '—'}</span>
                              {grupo.paquete?.destino && (
                                <span className="ml-2 text-gray-500">· {grupo.paquete.destino}</span>
                              )}
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Fechas</span>
                              <span className="font-medium text-gray-900">
                                {formatDateRange(grupo.fecha_inicio, grupo.fecha_fin)}
                              </span>
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Tipo viaje</span>
                              <span className="font-medium text-gray-900">{tipoViajeLabel(grupo.tipo_viaje)}</span>
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Capacidad</span>
                              <span className="font-medium text-gray-900">{grupo.capacidad} personas</span>
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">N. SG</span>
                              <span className="font-medium text-gray-900">{grupo.subgrupos_count ?? 0} subgrupos</span>
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Fichas</span>
                              <VerFichasToggle grupo={grupo} />
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                            <ItinerarioButton grupo={grupo} withLabel />

                            <Link
                              href={route('grupos.participantes.index', grupo.id)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-orange-700 hover:text-orange-800 hover:bg-orange-50 transition-colors"
                              title="Lista de pre-inscritos"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                              </svg>
                            </Link>

                            <Link
                              href={route('grupos.show', grupo.id)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-purple-700 hover:text-purple-800 hover:bg-purple-50 transition-colors"
                              title="Ver subgrupos"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                            </Link>

                            <Link
                              href={route('grupos.edit', grupo.id)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-blue-700 hover:text-blue-800 hover:bg-blue-50 transition-colors"
                              title="Editar grupo"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </Link>

                            <button
                              onClick={() => confirmDelete(grupo)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-red-700 hover:text-red-800 hover:bg-red-50 transition-colors"
                              title="Eliminar grupo"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-2 py-10 text-center text-gray-500">
                    <svg className="w-4 h-4 mb-4 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <p className="text-base font-medium mb-1">
                      {search ? 'No se encontraron grupos' : 'No hay grupos registrados'}
                    </p>
                    <p className="text-sm">
                      {search ? 'Intenta con otros términos de búsqueda.' : 'Comienza creando tu primer grupo de viaje.'}
                    </p>
                  </div>
                )}
              </div>

              {/* ======= Desktop table (md+) ======= */}
              <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grupo</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paquete</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fechas</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tipo viaje</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Capacidad</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cant.SG</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fichas</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {grupos.data.length > 0 ? (
                      grupos.data.map((grupo) => (
                        <tr key={grupo.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">{grupo.nombre}</div>
                              <div className="text-sm text-gray-500">{grupo.codigo}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">{grupo.paquete?.nombre}</div>
                              <div className="text-sm text-gray-500">{grupo.paquete?.destino}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {formatDateSafe(grupo.fecha_inicio)}
                              </div>
                              <div className="text-sm text-gray-500">
                                {formatDateSafe(grupo.fecha_fin)}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {tipoViajeLabel(grupo.tipo_viaje)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {grupo.capacidad} personas
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {grupo.subgrupos_count ?? 0} subgrupos
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {getStatusBadge(grupo.activo)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <VerFichasToggle grupo={grupo} />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2">
                              <ItinerarioButton grupo={grupo} />

                              <Link
                                href={route('grupos.participantes.index', grupo.id)}
                                className="inline-flex items-center justify-center w-9 h-9 text-orange-600 hover:text-orange-700 hover:bg-orange-50 rounded-lg transition-colors duration-200"
                                title="Lista de pre-inscritos"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                                </svg>
                              </Link>

                              <Link
                                href={route('grupos.show', grupo.id)}
                                className="inline-flex items-center justify-center w-9 h-9 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors duration-200"
                                title="Ver subgrupos"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                              </Link>

                              <Link
                                href={route('grupos.edit', grupo.id)}
                                className="inline-flex items-center justify-center w-9 h-9 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                                title="Editar grupo"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </Link>

                              <button
                                onClick={() => confirmDelete(grupo)}
                                className="inline-flex items-center justify-center w-9 h-9 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200"
                                title="Eliminar grupo"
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
                        <td colSpan={9} className="px-6 py-12 text-center">
                          <div className="flex flex-col items-center justify-center text-gray-500">
                            <svg className="w-4 h-4 mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <p className="text-lg font-medium mb-1">
                              {search ? 'No se encontraron grupos' : 'No hay grupos registrados'}
                            </p>
                            <p className="text-sm">
                              {search ? 'Intenta con otros términos de búsqueda.' : 'Comienza creando tu primer grupo de viaje.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {grupos.links && grupos.links.length > 3 && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="text-xs sm:text-sm text-gray-700">
                    Mostrando <span className="font-medium">{grupos.from}</span> a <span className="font-medium">{grupos.to}</span> de <span className="font-medium">{grupos.total}</span> resultados
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {grupos.links.map((link, index) => {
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

      {/* Delete confirmation modal */}
      <Modal show={showDeleteModal} onClose={() => setShowDeleteModal(false)}>
        <div className="p-6 sm:p-8 bg-white rounded-xl">
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-shrink-0 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-1">
                Confirmar eliminación
              </h2>
              <p className="text-sm text-gray-600">
                Esta acción no se puede deshacer
              </p>
            </div>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-700">
              ¿Estás seguro de que deseas eliminar el grupo <span className="font-medium text-gray-900">"{grupoToDelete?.nombre}"</span>? 
              Todos los datos asociados se perderán permanentemente.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:justify-end gap-2 sm:gap-3">
            <SecondaryButton
              onClick={() => setShowDeleteModal(false)}
              className="px-6 py-2.5 text-sm font-medium"
            >
              Cancelar
            </SecondaryButton>
            <DangerButton
              onClick={deleteGrupo}
              className="px-6 py-2.5 text-sm font-medium bg-red-600 hover:bg-red-700 focus:ring-red-500"
            >
              Eliminar grupo
            </DangerButton>
          </div>
        </div>
      </Modal>
    </AuthenticatedLayout>
  );
}
