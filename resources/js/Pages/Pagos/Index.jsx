import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showDelete, showError, showSuccess } from '../../utils/swal';
import PagoFormModal, {
  estadoLabels,
  prioridadLabels,
  tipoProveedorLabels,
} from './PagoFormModal';
import PagoCuotasModal from './PagoCuotasModal';

function pageLabel(label) {
  return label
    .replace('&laquo; Previous', 'Anterior')
    .replace('Next &raquo;', 'Siguiente');
}

function estadoBadgeClass(estado) {
  const classes = {
    1: 'bg-green-100 text-green-800 border-green-200',
    2: 'bg-amber-100 text-amber-800 border-amber-200',
  };

  return classes[estado] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function prioridadBadgeClass(prioridad) {
  const classes = {
    alta: 'bg-red-100 text-red-800 border-red-200',
    media: 'bg-blue-100 text-blue-800 border-blue-200',
    baja: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  return classes[prioridad] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function EstadoBadge({ estado }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${estadoBadgeClass(estado)}`}>
      {estadoLabels[estado] || 'Sin estado'}
    </span>
  );
}

function PrioridadBadge({ prioridad }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${prioridadBadgeClass(prioridad)}`}>
      {prioridadLabels[prioridad] || 'Sin prioridad'}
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

function formatCurrency(monto, moneda) {
  const numericAmount = Number(monto);
  if (Number.isNaN(numericAmount)) {
    return `${monto ?? '0'} ${moneda || ''}`.trim();
  }

  try {
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: moneda || 'PEN',
    }).format(numericAmount);
  } catch {
    return `${numericAmount.toFixed(2)} ${moneda || ''}`.trim();
  }
}

function grupoLabel(grupo) {
  return grupo?.nombre || 'Sin grupo';
}

function proveedorNombre(pago) {
  return pago.proveedor?.nombre || 'Sin proveedor';
}

function proveedorTipo(pago) {
  const tipo = pago.proveedor?.tipo;
  return tipoProveedorLabels[tipo] || tipo || '—';
}

const compactSelectClass =
  'h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-900 shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500';

const toolbarInputClass =
  '!h-10 !py-2 !px-3 !rounded-lg !bg-white w-full min-w-0 flex-1 text-sm shadow-sm focus:!ring-red-500 focus:!border-red-500 placeholder-gray-400';

export default function Index({ pagos, filters, grupos, proveedores = [], usuariosAsignables = [], creators = [] }) {
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const [prioridad, setPrioridad] = useState(filters.prioridad || '');
  const [estado, setEstado] = useState(filters.estado ? String(filters.estado) : '');
  const [createdBy, setCreatedBy] = useState(filters.created_by ? String(filters.created_by) : '');
  const [showPagoModal, setShowPagoModal] = useState(false);
  const [selectedPago, setSelectedPago] = useState(null);
  const [showCuotasModal, setShowCuotasModal] = useState(false);
  const [selectedPagoCuotas, setSelectedPagoCuotas] = useState(null);

  const buildQuery = ({ search = filters.search || '', prioridad: nextPrioridad = prioridad, estado: nextEstado = estado, created_by: nextCreatedBy = createdBy } = {}) => {
    const query = {
      search,
      prioridad: nextPrioridad,
      estado: nextEstado,
      created_by: nextCreatedBy,
    };

    Object.keys(query).forEach((key) => {
      if (!query[key]) {
        delete query[key];
      }
    });

    return query;
  };

  const hasActiveFilters = Boolean(filters.search || filters.prioridad || filters.estado || filters.created_by);

  const navigateWithQuery = (query) => {
    router.get(route('pagos.index'), query, {
      preserveState: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    navigateWithQuery(buildQuery({ search: searchInput }));
  };

  const handlePrioridadChange = (e) => {
    const value = e.target.value;
    setPrioridad(value);
    navigateWithQuery(buildQuery({ prioridad: value }));
  };

  const handleEstadoChange = (e) => {
    const value = e.target.value;
    setEstado(value);
    navigateWithQuery(buildQuery({ estado: value }));
  };

  const handleCreatedByChange = (e) => {
    const value = e.target.value;
    setCreatedBy(value);
    navigateWithQuery(buildQuery({ created_by: value }));
  };

  const clearFilters = () => {
    setSearchInput('');
    setPrioridad('');
    setEstado('');
    setCreatedBy('');
    navigateWithQuery({});
  };

  const confirmDelete = async (pago) => {
    const result = await showDelete(
      `¿Eliminar el pago de "${proveedorNombre(pago)}"?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('pagos.destroy', pago.id), {
        onSuccess: () => showSuccess('Pago eliminado', 'El pago fue eliminado exitosamente.'),
        onError: () => showError('Error', 'No se pudo eliminar el pago.'),
      });
    }
  };

  const openCreateModal = () => {
    setSelectedPago(null);
    setShowPagoModal(true);
  };

  const openEditModal = (pago) => {
    setSelectedPago(pago);
    setShowPagoModal(true);
  };

  const closePagoModal = () => {
    setShowPagoModal(false);
    setSelectedPago(null);
  };

  const openCuotasModal = (pago) => {
    setSelectedPagoCuotas(pago);
    setShowCuotasModal(true);
  };

  const closeCuotasModal = () => {
    setShowCuotasModal(false);
    setSelectedPagoCuotas(null);
  };

  const refreshSelectedPagoCuotas = () => {
    const pagoId = selectedPagoCuotas?.id;
    if (!pagoId) {
      return;
    }

    router.reload({
      only: ['pagos'],
      preserveScroll: true,
      onSuccess: (page) => {
        const updated = page.props.pagos.data.find((p) => p.id === pagoId);
        if (updated) {
          setSelectedPagoCuotas(updated);
        }
      },
    });
  };

  return (
    <AuthenticatedLayout>
      <Head title="Pagos" />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="mx-auto w-full max-w-screen-2xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">Gestión de Pagos</h2>
            <PrimaryButton
              type="button"
              size="lg"
              onClick={openCreateModal}
              className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Registrar Pago
            </PrimaryButton>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-2 sm:px-4 md:px-6 py-3 sm:py-4 md:py-6">
              <div className="mb-5 sm:mb-8">
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:shrink-0">
                      <select
                        value={prioridad}
                        onChange={handlePrioridadChange}
                        className={`${compactSelectClass} w-full sm:w-32`}
                        aria-label="Filtrar por prioridad"
                      >
                        <option value="">Prioridad</option>
                        {Object.entries(prioridadLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={estado}
                        onChange={handleEstadoChange}
                        className={`${compactSelectClass} w-full sm:w-32`}
                        aria-label="Filtrar por estado"
                      >
                        <option value="">Estado</option>
                        {Object.entries(estadoLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={createdBy}
                        onChange={handleCreatedByChange}
                        className={`${compactSelectClass} w-full sm:w-36`}
                        aria-label="Filtrar por creado por"
                      >
                        <option value="">Creado por</option>
                        {creators.map((creator) => (
                          <option key={creator.id} value={creator.id}>
                            {creator.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="hidden xl:block h-9 w-px shrink-0 bg-gray-300" aria-hidden="true" />

                    <form
                      onSubmit={handleSearch}
                      className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <TextInput
                        type="text"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Buscar por grupo o proveedor..."
                        className={toolbarInputClass}
                      />
                      <PrimaryButton
                        type="submit"
                        size="sm"
                        className="!h-10 w-full shrink-0 gap-2 px-4 sm:w-auto"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        Buscar
                      </PrimaryButton>
                    </form>

                    {hasActiveFilters && (
                      <SecondaryButton
                        type="button"
                        onClick={clearFilters}
                        className="!h-10 w-full shrink-0 px-4 text-sm normal-case sm:w-auto xl:w-auto"
                      >
                        Limpiar
                      </SecondaryButton>
                    )}
                  </div>
              </div>

              <div className="md:hidden">
                {pagos.data.length > 0 ? (
                  <ul className="space-y-3">
                    {pagos.data.map((pago) => (
                      <li key={pago.id}>
                        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-gray-900">{proveedorNombre(pago)}</div>
                              <div className="mt-1 text-sm text-gray-500">
                                {proveedorTipo(pago)}
                              </div>
                            </div>
                            <EstadoBadge estado={pago.estado} />
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2 text-sm">
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Grupo</span>
                              <span className="font-medium text-gray-900">{grupoLabel(pago.grupo)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <PrioridadBadge prioridad={pago.prioridad} />
                              <span className="text-gray-600">Cuota {pago.numero_cuota}</span>
                            </div>
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Monto</span>
                              <span className="font-medium text-gray-900">{formatCurrency(pago.monto, pago.moneda)}</span>
                            </div>
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Vence</span>
                              <span className="font-medium text-gray-900">{formatDate(pago.fecha_vencimiento)}</span>
                            </div>
                            <div>
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Creado por</span>
                              <span className="font-medium text-gray-900">{pago.creator?.name || 'Sistema'}</span>
                              <span className="block text-gray-500">{formatDate(pago.created_at)}</span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-end gap-2">

                            <button
                              type="button"
                              onClick={() => openCuotasModal(pago)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-green-700 hover:text-green-800 hover:bg-green-50 transition-colors"
                              title="Cuotas"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(pago)}
                              className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[#b9272d] transition-colors hover:bg-red-50 hover:text-[#8f252a]"
                              title="Editar pago"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              onClick={() => confirmDelete(pago)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-red-700 hover:text-red-800 hover:bg-red-50 transition-colors"
                              title="Eliminar pago"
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
                    <p className="mb-1 text-base font-medium">
                      {hasActiveFilters ? 'No se encontraron pagos' : 'No hay pagos registrados'}
                    </p>
                    <p className="text-sm">
                      {hasActiveFilters ? 'Intente con otros filtros o términos de búsqueda.' : 'Comience registrando su primer pago.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grupo</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Proveedor</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cuota</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prioridad</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vencimiento</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Monto</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Creado por</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Registro</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {pagos.data.length > 0 ? (
                      pagos.data.map((pago) => (
                        <tr key={pago.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{grupoLabel(pago.grupo)}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="text-sm font-medium text-gray-900">{proveedorNombre(pago)}</div>
                            <div className="text-sm text-gray-500">{proveedorTipo(pago)}</div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-900">
                            {pago.numero_cuota}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <PrioridadBadge prioridad={pago.prioridad} />
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <EstadoBadge estado={pago.estado} />
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-900">
                            {formatDate(pago.fecha_vencimiento)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-900">
                            {formatCurrency(pago.monto, pago.moneda)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-900">
                            {pago.creator?.name || 'Sistema'}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(pago.created_at)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2">
                              

                              <button
                                type="button"
                                onClick={() => openCuotasModal(pago)}
                                className="inline-flex items-center justify-center w-9 h-9 text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors duration-200"
                                title="Cuotas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditModal(pago)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#b9272d] transition-colors duration-200 hover:bg-red-50 hover:text-[#8f252a]"
                                title="Editar pago"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>

                              <button
                                type="button"
                                onClick={() => confirmDelete(pago)}
                                className="inline-flex items-center justify-center w-9 h-9 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200"
                                title="Eliminar pago"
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
                        <td colSpan="10" className="px-6 py-10 text-center text-gray-500">
                          No se encontraron pagos.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {pagos.links.length > 3 && (
                <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-600">
                    Mostrando {pagos.from} a {pagos.to} de {pagos.total} pagos
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {pagos.links.map((link, index) => (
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

      <PagoFormModal
        show={showPagoModal}
        pago={selectedPago}
        grupos={grupos}
        proveedores={proveedores}
        usuariosAsignables={usuariosAsignables}
        onClose={closePagoModal}
      />

      <PagoCuotasModal
        show={showCuotasModal}
        pago={selectedPagoCuotas}
        onClose={closeCuotasModal}
        onUpdated={refreshSelectedPagoCuotas}
      />
    </AuthenticatedLayout>
  );
}
