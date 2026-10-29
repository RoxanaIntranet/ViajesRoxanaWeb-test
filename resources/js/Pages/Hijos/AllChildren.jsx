import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import Card from '@/Components/Card';
import { showDelete, showSuccess, showError } from '../../utils/swal';
import { relevantEnrollment } from '@/utils/tripPresentation';
import { TIPO_VIAJE_FULL_DAY } from '@/utils/tipoViaje';

function formFilled(percentage) {
  return Number(percentage) >= 100;
}

function luggageApplies(inscripciones = []) {
  if (!inscripciones.length) return true;

  return !inscripciones.every((inscripcion) => Number(inscripcion.grupo?.tipo_viaje) === TIPO_VIAJE_FULL_DAY);
}

function orderedEnrollments(inscripciones = []) {
  const withGroup = inscripciones.filter((inscripcion) => inscripcion?.grupo);
  const relevant = relevantEnrollment(withGroup);
  const ordered = relevant
    ? [relevant, ...withGroup.filter((inscripcion) => inscripcion.id !== relevant.id)]
    : [];

  return [...ordered, ...inscripciones.filter((inscripcion) => !inscripcion?.grupo)];
}

function FormChip({ short, title, filled, applies }) {
  const text = !applies ? 'N/A' : filled ? 'Sí' : 'No';
  const detail = !applies ? 'No aplica' : filled ? 'Completado' : 'Pendiente';
  const tone = !applies
    ? 'bg-gray-100 text-gray-500'
    : filled
      ? 'bg-emerald-50 text-emerald-700'
      : 'bg-amber-50 text-amber-700';

  return (
    <span title={`${title}: ${detail}`} className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-4 ${tone}`}>
      {short}
      <span className="font-medium">{text}</span>
    </span>
  );
}

const selectClass = 'h-12 w-full rounded-lg border-gray-300 bg-white text-sm shadow-sm focus:border-red-500 focus:ring-red-500';

export default function AllChildren({ hijos, filters, grupos = [], isAdmin }) {
  const [search, setSearch] = useState(filters.search || '');
  const [grupoId, setGrupoId] = useState(String(filters.grupo_id || ''));
  const [subgrupoId, setSubgrupoId] = useState(String(filters.subgrupo_id || ''));
  const [formularios, setFormularios] = useState(filters.formularios || '');
  const [celular, setCelular] = useState(filters.celular || '');
  const selectedGroup = grupos.find((grupo) => String(grupo.id) === grupoId);
  const subgrupoOptions = selectedGroup
    ? selectedGroup.subgrupos || []
    : grupos.flatMap((grupo) => (grupo.subgrupos || []).map((subgrupo) => ({
      ...subgrupo,
      nombre: `${grupo.nombre} — ${subgrupo.nombre}`,
    })));
  const hasFilters = Boolean(search.trim() || grupoId || subgrupoId || formularios || celular);
  const appliedFilters = Object.fromEntries(
    Object.entries({
      search: filters.search || '',
      grupo_id: filters.grupo_id || '',
      subgrupo_id: filters.subgrupo_id || '',
      formularios: filters.formularios || '',
      celular: filters.celular || '',
    }).filter(([, value]) => value !== '')
  );
  const currentHijos = hijos.data || hijos;
  const currentPage = hijos.current_page || 1;
  const totalPages = hijos.last_page || 1;
  const startIndex = (hijos.from ?? (currentHijos.length ? 1 : 0)) - 1;
  const endIndex = hijos.to ?? currentHijos.length;
  const totalHijos = hijos.total ?? currentHijos.length;

  const visit = (next = {}) => {
    const query = {
      search: (next.search ?? search).trim(),
      grupo_id: next.grupo_id ?? grupoId,
      subgrupo_id: next.subgrupo_id ?? subgrupoId,
      formularios: next.formularios ?? formularios,
      celular: next.celular ?? celular,
    };
    const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '' && value != null));
    if (next.page > 1) params.page = next.page;

    router.get(route('hijos.all'), params, {
      preserveState: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    visit();
  };

  const clearFilters = () => {
    setSearch('');
    setGrupoId('');
    setSubgrupoId('');
    setFormularios('');
    setCelular('');
    router.get(route('hijos.all'), {}, {
      preserveState: true,
      replace: true,
    });
  };

  const handleGrupoChange = (value) => {
    const options = grupos.find((grupo) => String(grupo.id) === value)?.subgrupos || [];
    const nextSubgrupo = options.some((subgrupo) => String(subgrupo.id) === subgrupoId) ? subgrupoId : '';
    setGrupoId(value);
    setSubgrupoId(nextSubgrupo);
    visit({ grupo_id: value, subgrupo_id: nextSubgrupo });
  };

  const handlePageChange = (page) => {
    visit({ page });
  };

  const confirmDelete = async (hijo) => {
    const result = await showDelete(
      `¿Eliminar "${hijo.nombres}"?`,
      'Esta acción eliminará el hijo permanentemente'
    );

    if (result.isConfirmed) {
      router.delete(route('hijos.destroy', hijo.id), {
        onSuccess: () => {
          showSuccess('¡Eliminado!', 'El hijo ha sido eliminado exitosamente.');
        },
        onError: () => {
          showError('Error', 'No se pudo eliminar el hijo. Intenta nuevamente.');
        }
      });
    }
  };

  return (
    <AuthenticatedLayout>
      <Head title="Todos los Hijos" />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-screen-2xl mx-auto">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-red-600">
                Todos los Hijos
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Revisa el grupo y si el apoderado completó los formularios
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={route('hijos.index')} className="w-full sm:w-auto">
                <SecondaryButton size="lg" className="w-full sm:w-auto gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  Volver a Vista por Padres
                </SecondaryButton>
              </Link>
              <a
                href={route('hijos.all.pdf', appliedFilters)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-6 py-3 text-base font-medium text-red-600 shadow-sm transition hover:border-red-300 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:w-auto"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                </svg>
                Exportar PDF
              </a>
              <Link href={route('hijos.create')} className="w-full sm:w-auto">
                <PrimaryButton size="lg" className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Registrar Nuevo Hijo
                </PrimaryButton>
              </Link>
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="px-4 sm:px-6 md:px-8 py-5 sm:py-6 md:py-8">
              {/* Search bar */}
              <form onSubmit={handleSearch} className="mb-5 grid grid-cols-1 items-end gap-3 sm:mb-8 lg:grid-cols-[minmax(16rem,1.4fr)_repeat(4,minmax(9rem,1fr))_auto]">
                <div>
                  <label htmlFor="search" className="mb-1 block text-xs font-medium text-gray-500">Buscar</label>
                  <TextInput
                    id="search"
                    type="text"
                    placeholder="Alumno, documento o apoderado"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-12 w-full rounded-lg border-gray-300 px-4 shadow-sm focus:border-red-500 focus:ring-red-500"
                  />
                </div>
                <div>
                  <label htmlFor="grupo_id" className="mb-1 block text-xs font-medium text-gray-500">Grupo</label>
                  <select id="grupo_id" value={grupoId} onChange={(e) => handleGrupoChange(e.target.value)} className={selectClass}>
                    <option value="">Todos</option>
                    {grupos.map((grupo) => (
                      <option key={grupo.id} value={grupo.id}>{grupo.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="subgrupo_id" className="mb-1 block text-xs font-medium text-gray-500">Subgrupo</label>
                  <select
                    id="subgrupo_id"
                    value={subgrupoId}
                    onChange={(e) => {
                      setSubgrupoId(e.target.value);
                      visit({ subgrupo_id: e.target.value });
                    }}
                    className={selectClass}
                  >
                    <option value="">Todos</option>
                    {subgrupoOptions.map((subgrupo) => (
                      <option key={subgrupo.id} value={subgrupo.id}>{subgrupo.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="formularios" className="mb-1 block text-xs font-medium text-gray-500">Formularios</label>
                  <select
                    id="formularios"
                    value={formularios}
                    onChange={(e) => {
                      setFormularios(e.target.value);
                      visit({ formularios: e.target.value });
                    }}
                    className={selectClass}
                  >
                    <option value="">Todos</option>
                    <option value="si">Completados</option>
                    <option value="no">Pendientes</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="celular" className="mb-1 block text-xs font-medium text-gray-500">Celular del alumno</label>
                  <select
                    id="celular"
                    value={celular}
                    onChange={(e) => {
                      setCelular(e.target.value);
                      visit({ celular: e.target.value });
                    }}
                    className={selectClass}
                  >
                    <option value="">Todos</option>
                    <option value="si">Registrado</option>
                    <option value="no">Sin registrar</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <PrimaryButton type="submit" className="h-12 gap-2 bg-red-600 px-4 hover:bg-red-700 focus:ring-red-500">
                    Buscar
                  </PrimaryButton>
                  {hasFilters && (
                    <SecondaryButton type="button" onClick={clearFilters} className="h-12 px-4">
                      Limpiar
                    </SecondaryButton>
                  )}
                </div>
              </form>

              {/* Statistics */}
              <div className="grid grid-cols-1 sm:grid-cols-1 gap-4 mb-6 max-w-xs">
                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <svg className="h-8 w-8 text-[#b9272d]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-[#b9272d]">Total Hijos</p>
                      <p className="text-2xl font-semibold text-[#6f1d22]">{totalHijos}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Children table */}
              {currentHijos && currentHijos.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Hijo
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Padre/Madre
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Celular
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Grupo / Subgrupo
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Formularios
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Emergencia
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {currentHijos.map((hijo) => {
                        const inscripciones = orderedEnrollments(hijo.inscripciones || []);
                        const fichasAplican = inscripciones.some((inscripcion) => Boolean(inscripcion.grupo?.ver_fichas));
                        const contactos = hijo.contactos_emergencia || [];

                        return (
                        <tr key={hijo.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 ring-1 ring-red-200">
                                <svg className="h-5 w-5 text-[#b9272d]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1.01M15 10h1.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              </div>
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">{hijo.nombres}</div>
                                <div className="text-sm text-gray-500">{hijo.doc_tipo}: {hijo.doc_numero}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{hijo.user?.name}</div>
                            <div className="text-sm text-gray-500">{hijo.user?.email}</div>
                            {hijo.user?.phone && (
                              <div className="text-sm text-gray-500">{hijo.user.phone}</div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={hijo.celular ? 'text-sm text-gray-900' : 'text-sm text-gray-400'}>
                              {hijo.celular || 'No registrado'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {inscripciones.length > 0 ? (
                              <div className="space-y-2">
                                {inscripciones.map((inscripcion) => (
                                  <div key={inscripcion.id}>
                                    <div className="text-sm font-medium text-gray-900">
                                      {inscripcion.grupo?.nombre || 'Sin grupo'}
                                    </div>
                                    <div className="text-sm text-gray-500">
                                      {inscripcion.subgrupo?.nombre || 'Sin subgrupo'}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400">Sin inscripción</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1">
                              <FormChip short="Med" title="Ficha médica" filled={formFilled(hijo.salud_ficha?.porcentaje_salud)} applies={fichasAplican} />
                              <FormChip short="Nut" title="Ficha nutricional" filled={formFilled(hijo.nutricion_ficha?.porcentaje_nutricion)} applies={fichasAplican} />
                              <FormChip short="Eq" title="Equipaje" filled={Number(hijo.equipajes_count) > 0} applies={luggageApplies(inscripciones)} />
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {contactos.length > 0 ? (
                              <div className="space-y-1.5">
                                {contactos.map((contacto) => (
                                  <div key={contacto.id} className="text-sm leading-4">
                                    <div className="font-medium text-gray-900">{contacto.nombre}</div>
                                    <div className="text-gray-500">{contacto.telefono}</div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400">Sin contactos</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={route('hijos.show', hijo.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b9272d] transition-colors hover:bg-red-50 hover:text-[#8f252a]"
                                title="Ver detalles"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </Link>
                              <Link
                                href={route('hijos.edit', hijo.id)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b9272d] transition-colors hover:bg-red-50 hover:text-[#8f252a]"
                                title="Editar"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </Link>
                              {isAdmin && (
                                <button
                                  onClick={() => confirmDelete(hijo)}
                                  className="inline-flex items-center justify-center w-8 h-8 text-red-600 hover:text-red-700 hover:bg-red-100 rounded-lg transition-colors"
                                  title="Eliminar"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {search ? 'No se encontraron resultados' : 'No hay hijos registrados'}
                  </h3>
                  <p className="text-gray-600">
                    {search ? 'Intenta con otros términos de búsqueda.' : 'Los hijos aparecerán aquí cuando sean registrados.'}
                  </p>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-between border-t border-gray-200 pt-6">
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <span>Mostrando</span>
                    <span className="font-medium">{startIndex + 1}</span>
                    <span>a</span>
                    <span className="font-medium">{endIndex}</span>
                    <span>de</span>
                    <span className="font-medium">{totalHijos}</span>
                    <span>hijos</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Previous button */}
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="relative inline-flex items-center px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-l-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                      Anterior
                    </button>

                    {/* Page numbers */}
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNum}
                          onClick={() => handlePageChange(pageNum)}
                          className={`relative inline-flex items-center px-4 py-2 text-sm font-medium border ${
                            currentPage === pageNum
                              ? 'z-10 bg-red-50 border-red-500 text-red-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    {/* Next button */}
                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= totalPages}
                      className="relative inline-flex items-center px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-r-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Siguiente
                      <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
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
