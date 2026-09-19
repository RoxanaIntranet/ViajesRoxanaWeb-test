import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showConfirm, showDelete, showError, showSuccess } from '../../utils/swal';
import PulseraFormModal, { destinoLabels, estadoLabels } from './PulseraFormModal';

function pageLabel(label) {
  return label
    .replace(/<[^>]+>/g, '')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&nbsp;/g, ' ')
    .replace('Previous', 'Anterior')
    .replace('Next', 'Siguiente')
    .trim();
}

function buildIndexQuery({ search = '', estado = '' } = {}) {
  const query = {};
  if (search) query.search = search;
  if (estado) query.estado = estado;
  return query;
}

function estadoBadgeClass(estado) {
  const classes = {
    1: 'bg-green-100 text-green-800 border-green-200',
    2: 'bg-blue-100 text-blue-800 border-blue-200',
    3: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    4: 'bg-red-100 text-red-800 border-red-200',
    5: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  return classes[estado] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function EstadoBadge({ estado }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${estadoBadgeClass(estado)}`}>
      {estadoLabels[estado] || 'Sin estado'}
    </span>
  );
}

function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function destinoAsignadoLabel(pulsera) {
  if (Number(pulsera.tipo) === 2) {
    const alumno = pulsera.hijo?.nombres
      || pulsera.participante?.nombres
      || pulsera.equipaje?.hijo?.nombres;

    if (pulsera.equipaje?.num_etiqueta) {
      return alumno ? `${alumno} · ${pulsera.equipaje.num_etiqueta}` : `Etiqueta ${pulsera.equipaje.num_etiqueta}`;
    }

    if (pulsera.equipaje?.tip_maleta) {
      return alumno ? `${alumno} · ${pulsera.equipaje.tip_maleta}` : pulsera.equipaje.tip_maleta;
    }

    return alumno || 'Sin asignar';
  }

  if (pulsera.hijo) return pulsera.hijo.nombres;
  if (pulsera.participante) return pulsera.participante.nombres;
  return 'Sin asignar';
}

function destinoAsignadoDetalle(pulsera) {
  if (Number(pulsera.tipo) === 2) {
    const partes = [];

    if (pulsera.participante) {
      if (pulsera.participante.doc_numero) partes.push(pulsera.participante.doc_numero);
      partes.push('Pendiente de vinculación');
    } else {
      const hijo = pulsera.hijo || pulsera.equipaje?.hijo;
      if (hijo?.doc_numero) partes.push(hijo.doc_numero);
      if (hijo?.user?.name) partes.push(`Apoderado: ${hijo.user.name}`);
    }

    if (!pulsera.equipaje) partes.push('Ficha de maleta pendiente');

    return partes.join(' · ') || null;
  }

  if (pulsera.participante) {
    const partes = [];
    if (pulsera.participante.doc_numero) partes.push(pulsera.participante.doc_numero);
    if (pulsera.participante.grupo?.nombre) partes.push(`Grupo: ${pulsera.participante.grupo.nombre}`);
    if (pulsera.participante.subgrupo?.nombre) partes.push(`Subgrupo: ${pulsera.participante.subgrupo.nombre}`);
    partes.push('Pendiente de vinculación');
    return partes.join(' · ');
  }

  if (!pulsera.hijo) return null;
  const partes = [];
  if (pulsera.hijo.doc_numero) partes.push(pulsera.hijo.doc_numero);
  if (pulsera.hijo.user?.name) partes.push(`Apoderado: ${pulsera.hijo.user.name}`);
  return partes.join(' · ') || null;
}

function publicUrl(pulsera) {
  return Number(pulsera.tipo) === 2
    ? route('ficha-publica.maleta', pulsera.token)
    : route('ficha-publica.show', pulsera.token);
}

async function copyPublicUrl(url) {
  try {
    await navigator.clipboard.writeText(url);
    showSuccess('URL copiada', 'La URL pública de la pulsera fue copiada al portapapeles.');
  } catch {
    showError('Error', 'No se pudo copiar la URL.');
  }
}

export default function Index({ pulseras, filters, asignadasCount = 0, hijos, participantes, equipajes }) {
  const [search, setSearch] = useState(filters.search || '');
  const [estado, setEstado] = useState(filters.estado ? String(filters.estado) : '');
  const [showPulseraModal, setShowPulseraModal] = useState(false);
  const [selectedPulsera, setSelectedPulsera] = useState(null);
  const hasFilters = Boolean(filters.search || filters.estado);

  const applyFilters = (next = {}) => {
    router.get(route('Fichas-nfc.index'), buildIndexQuery({
      search,
      estado,
      ...next,
    }), {
      preserveState: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    applyFilters({ search, estado });
  };

  const handleEstadoChange = (value) => {
    setEstado(value);
    applyFilters({ search, estado: value });
  };

  const clearFilters = () => {
    setSearch('');
    setEstado('');
    applyFilters({ search: '', estado: '' });
  };

  const confirmLiberarAsignadas = async () => {
    if (!asignadasCount) {
      showError('Sin pulseras asignadas', 'No hay fichas NFC en estado Asignada para liberar.');
      return;
    }

    const result = await showConfirm(
      '¿Liberar todas las pulseras asignadas?',
      `Se quitará el destino de ${asignadasCount} ficha${asignadasCount === 1 ? '' : 's'} en estado Asignada. Quedarán disponibles y sin alumno ni maleta. Perdidas, bloqueadas o dañadas no se modifican.`,
      'Sí, liberar',
      'Cancelar'
    );

    if (!result.isConfirmed) {
      return;
    }

    router.post(route('Fichas-nfc.liberar-asignadas'), {}, {
      preserveScroll: true,
      onSuccess: (page) => {
        showSuccess(
          'Pulseras liberadas',
          page.props.flash?.success || 'Las fichas asignadas quedaron disponibles y sin destino.'
        );
      },
      onError: () => showError('Error', 'No se pudo liberar las pulseras NFC.'),
    });
  };

  const confirmDelete = async (pulsera) => {
    const result = await showDelete(
      `¿Eliminar la pulsera "${pulsera.nombre}"?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('Fichas-nfc.destroy', pulsera.id), {
        preserveScroll: true,
        onSuccess: () => showSuccess('Pulsera eliminada', 'La ficha NFC fue eliminada exitosamente.'),
        onError: () => showError('Error', 'No se pudo eliminar la ficha NFC.'),
      });
    }
  };

  const openCreateModal = () => {
    setSelectedPulsera(null);
    setShowPulseraModal(true);
  };

  const openEditModal = (pulsera) => {
    setSelectedPulsera(pulsera);
    setShowPulseraModal(true);
  };

  const closePulseraModal = () => {
    setShowPulseraModal(false);
    setSelectedPulsera(null);
  };

  return (
    <AuthenticatedLayout>
      <Head title="Pulseras NFC" />

      <div className="px-3 sm:px-4 md:px-5 py-5 sm:py-6">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">Gestión de Fichas NFC</h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href={route('check-in.index')}>
                <SecondaryButton type="button" className="w-full justify-center sm:w-auto">
                  Asignar alumnos
                </SecondaryButton>
              </Link>
              <SecondaryButton
                type="button"
                onClick={confirmLiberarAsignadas}
                disabled={!asignadasCount}
                className="w-full justify-center sm:w-auto"
              >
                Liberar asignadas{asignadasCount ? ` (${asignadasCount})` : ''}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                size="lg"
                onClick={openCreateModal}
                className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Registrar Pulseras
              </PrimaryButton>
            </div>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-4 sm:px-5 md:px-8 py-5 sm:py-6 md:py-8">
              <div className="mb-5 sm:mb-8">
                <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 sm:gap-4 items-end">
                  <TextInput
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por token, alumno, maleta o etiqueta..."
                    className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400"
                  />
                  <select
                    value={estado}
                    onChange={(e) => handleEstadoChange(e.target.value)}
                    aria-label="Filtrar por estado"
                    className="w-full sm:w-44 px-4 py-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  >
                    <option value="">Todos los estados</option>
                    {Object.entries(estadoLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <div className="flex w-full sm:w-auto gap-2 sm:gap-3">
                    <PrimaryButton
                      type="submit"
                      className="flex-1 sm:flex-none gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500 px-4 sm:px-5 py-3"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Buscar
                    </PrimaryButton>
                    {hasFilters && (
                      <SecondaryButton
                        type="button"
                        onClick={clearFilters}
                        className="flex-1 sm:flex-none gap-2 px-4 sm:px-5 py-3"
                      >
                        Limpiar
                      </SecondaryButton>
                    )}
                  </div>
                </form>
              </div>

              <div className="md:hidden">
                {pulseras.data.length > 0 ? (
                  <ul className="space-y-3">
                    {pulseras.data.map((pulsera) => (
                      <li key={pulsera.id}>
                        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-gray-900">{pulsera.nombre}</div>
                              <div className="text-xs text-gray-500">ID {pulsera.id}</div>
                              <div className="mt-1 font-mono text-sm text-gray-600">{pulsera.token}</div>
                            </div>
                            <EstadoBadge estado={pulsera.estado} />
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 text-sm">
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">
                                {destinoLabels[pulsera.tipo] || 'Destino'}
                              </span>
                              <span
                                className={`font-medium ${
                                  destinoAsignadoLabel(pulsera) !== 'Sin asignar'
                                    ? 'text-gray-900'
                                    : 'text-gray-400'
                                }`}
                              >
                                {destinoAsignadoLabel(pulsera)}
                              </span>
                              {destinoAsignadoDetalle(pulsera) && (
                                <span className="block text-gray-500">{destinoAsignadoDetalle(pulsera)}</span>
                              )}
                            </div>
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Registrada</span>
                              <span className="font-medium text-gray-900">{formatDate(pulsera.created_at)}</span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => copyPublicUrl(publicUrl(pulsera))}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-gray-600 hover:text-gray-800 hover:bg-gray-100 transition-colors"
                              title="Copiar URL pública"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(pulsera)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-blue-700 hover:text-blue-800 hover:bg-blue-50 transition-colors"
                              title="Editar pulsera"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              onClick={() => confirmDelete(pulsera)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-red-700 hover:text-red-800 hover:bg-red-50 transition-colors"
                              title="Eliminar pulsera"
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
                    <p className="text-base font-medium mb-1">
                      {hasFilters ? 'No se encontraron pulseras' : 'No hay pulseras registradas'}
                    </p>
                    <p className="text-sm">
                      {hasFilters ? 'Intenta con otros filtros o términos de búsqueda.' : 'Comienza creando tu primera Fichas NFC.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Token</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Destino asignado</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Registrada</th>
                      <th className="px-5 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {pulseras.data.length > 0 ? (
                      pulseras.data.map((pulsera) => (
                        <tr key={pulsera.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{pulsera.nombre}</div>
                            <div className="text-xs text-gray-500">ID {pulsera.id}</div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="text-sm font-mono text-gray-700">{pulsera.token}</div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="text-xs uppercase tracking-wide text-gray-500">
                              {destinoLabels[pulsera.tipo] || 'Destino'}
                            </div>
                            <div
                              className={`text-sm ${
                                destinoAsignadoLabel(pulsera) !== 'Sin asignar'
                                  ? 'font-medium text-gray-900'
                                  : 'text-gray-400'
                              }`}
                            >
                              {destinoAsignadoLabel(pulsera)}
                            </div>
                            {destinoAsignadoDetalle(pulsera) && (
                              <div className="text-sm text-gray-500">{destinoAsignadoDetalle(pulsera)}</div>
                            )}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <EstadoBadge estado={pulsera.estado} />
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{formatDate(pulsera.created_at)}</div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => copyPublicUrl(publicUrl(pulsera))}
                                className="inline-flex items-center justify-center w-9 h-9 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                                title="Copiar URL pública"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditModal(pulsera)}
                                className="inline-flex items-center justify-center w-9 h-9 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                                title="Editar pulsera"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>

                              <button
                                type="button"
                                onClick={() => confirmDelete(pulsera)}
                                className="inline-flex items-center justify-center w-9 h-9 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200"
                                title="Eliminar pulsera"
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
                        <td colSpan="6" className="px-5 py-10 text-center text-gray-500">
                          No se encontraron pulseras NFC.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {pulseras.links.length > 3 && (
                <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-600">
                    Mostrando {pulseras.from} a {pulseras.to} de {pulseras.total} pulseras
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {pulseras.links.map((link, index) => (
                      <button
                        key={`${link.label}-${index}`}
                        type="button"
                        disabled={!link.url}
                        onClick={() => link.url && router.visit(link.url, { preserveState: true })}
                        className={`rounded-lg px-3 py-2 text-sm transition ${
                          link.active
                            ? 'bg-red-600 text-white'
                            : 'bg-white text-gray-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40'
                        }`}
                      >
                        {pageLabel(link.label)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <PulseraFormModal
        key={selectedPulsera?.id ?? 'create'}
        show={showPulseraModal}
        pulsera={selectedPulsera}
        hijos={hijos}
        participantes={participantes}
        equipajes={equipajes}
        onClose={closePulseraModal}
      />
    </AuthenticatedLayout>
  );
}
