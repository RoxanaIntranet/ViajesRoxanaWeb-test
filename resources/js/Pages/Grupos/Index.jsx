import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
  CalendarClock,
  ClipboardList,
  Clock3,
  Copy,
  MoreVertical,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import DangerButton from '@/Components/DangerButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import Modal from '@/Components/Modal';
import Card from '@/Components/Card';
import Dropdown from '@/Components/Dropdown';
import { formatDateRange } from '@/utils/dateUtils';
import { showSuccess, showError } from '../../utils/swal';
import { tipoViajeLabel } from '@/utils/tipoViaje';

function TableSwitch({ checked, onChange, activeClass = 'bg-red-600', ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 ${
        checked ? activeClass : 'bg-gray-300'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function participantesResumen(grupo) {
  const activos = grupo.participantes_activos_count ?? 0;
  const vinculados = grupo.participantes_vinculados_count ?? 0;
  const pendientes = Math.max(0, activos - vinculados);
  const capacidad = grupo.capacidad ?? 0;

  return { activos, vinculados, pendientes, capacidad };
}

function participantesBadgeClass(grupo) {
  const { activos, capacidad } = participantesResumen(grupo);
  if (capacidad > 0 && activos >= capacidad) {
    return 'border-red-200 bg-red-50 text-red-800';
  }
  if (capacidad > 0 && activos / capacidad >= 0.8) {
    return 'border-amber-200 bg-amber-50 text-amber-800';
  }
  return 'border-gray-200 bg-gray-50 text-gray-800';
}

async function copyGrupoCodigo(codigo) {
  if (!codigo) return;

  try {
    await navigator.clipboard.writeText(codigo);
    showSuccess('Código copiado', 'Listo para compartir en el registro de padres.');
  } catch {
    showError('Error', 'No se pudo copiar el código.');
  }
}

function GrupoCodigo({ codigo, showLabel = false }) {
  if (!codigo) {
    return <span className="text-xs text-gray-400">—</span>;
  }

  return (
    <div className={showLabel ? 'space-y-1' : ''}>
      {showLabel && (
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Código de registro</p>
      )}
      <div className="flex items-center gap-1.5">
        <code className="rounded-md border border-red-100 bg-red-50 px-2 py-0.5 font-mono text-xs font-semibold text-red-800">
          {codigo}
        </code>
        <button
          type="button"
          onClick={() => copyGrupoCodigo(codigo)}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          title="Copiar código"
          aria-label="Copiar código de registro"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function ParticipantesStat({ grupo }) {
  const { activos, vinculados, pendientes, capacidad } = participantesResumen(grupo);

  return (
    <div>
      <span
        className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${participantesBadgeClass(grupo)}`}
      >
        {activos}/{capacidad}
      </span>
      <p className="mt-1 text-[11px] text-gray-500">
        {vinculados} vinc. · {pendientes} pend.
      </p>
    </div>
  );
}

function GrupoActionsMenu({ grupo, onDelete, dropUp = false }) {
  const iconClass = 'h-4 w-4';

  return (
    <Dropdown>
      <Dropdown.Trigger>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 shadow-sm hover:bg-gray-50 hover:text-gray-900"
          aria-label="Acciones del grupo"
        >
          <MoreVertical className="h-4 w-4" aria-hidden />
        </button>
      </Dropdown.Trigger>
      <Dropdown.Content align="right" width="56" dropUp={dropUp} contentClasses="bg-white py-1">
        <Dropdown.Link href={route('grupos.show', grupo.id)} icon={<Users className={iconClass} />}>
          Subgrupos
        </Dropdown.Link>
        <Dropdown.Link href={route('grupos.participantes.index', grupo.id)} icon={<ClipboardList className={iconClass} />}>
          Pre-inscritos
        </Dropdown.Link>
        <Dropdown.Link href={route('grupos.itinerario.index', grupo.id)} icon={<Clock3 className={iconClass} />}>
          Itinerario
        </Dropdown.Link>
        <Dropdown.Link href={route('grupos.cronograma.index', grupo.id)} icon={<CalendarClock className={iconClass} />}>
          Cronograma
        </Dropdown.Link>
        <Dropdown.Link href={route('grupos.edit', grupo.id)} icon={<Pencil className={iconClass} />}>
          Editar grupo
        </Dropdown.Link>
        <div className="my-1 border-t border-gray-100" />
        <Dropdown.Button
          onClick={() => onDelete(grupo)}
          icon={<Trash2 className={iconClass} />}
          className="text-red-600 hover:bg-red-50 focus:bg-red-50 [&_span:first-child]:text-red-400"
        >
          Eliminar grupo
        </Dropdown.Button>
      </Dropdown.Content>
    </Dropdown>
  );
}

function GrupoCard({ grupo, onToggleActivo, onToggleVerFichas, onDelete }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-gray-900">{grupo.nombre}</p>
          <p className="truncate text-xs text-gray-500">{grupo.paquete?.nombre || 'Sin paquete'}</p>
          <div className="mt-2">
            <GrupoCodigo codigo={grupo.codigo} showLabel />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <TableSwitch
            checked={grupo.activo}
            onChange={() => onToggleActivo(grupo)}
            ariaLabel={grupo.activo ? 'Desactivar grupo' : 'Activar grupo'}
          />
          <GrupoActionsMenu grupo={grupo} onDelete={onDelete} dropUp />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:grid-cols-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Fechas</p>
          <p className="font-medium text-gray-800">{formatDateRange(grupo.fecha_inicio, grupo.fecha_fin)}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Participantes</p>
          <ParticipantesStat grupo={grupo} />
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Subgrupos</p>
          <p className="font-medium text-gray-800">{grupo.subgrupos_count ?? 0}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Fichas</p>
          <div className="mt-1">
            <TableSwitch
              checked={grupo.ver_fichas}
              onChange={() => onToggleVerFichas(grupo)}
              activeClass="bg-green-600"
              ariaLabel={grupo.ver_fichas ? 'Ocultar fichas' : 'Mostrar fichas'}
            />
          </div>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-gray-400">{tipoViajeLabel(grupo.tipo_viaje)}</p>
    </div>
  );
}

function EmptyState({ search }) {
  return (
    <div className="px-2 py-10 text-center text-gray-500">
      <p className="text-sm font-medium">
        {search ? 'No se encontraron grupos' : 'No hay grupos registrados'}
      </p>
      <p className="mt-1 text-xs">
        {search ? 'Prueba con otro término.' : 'Crea el primer grupo de viaje.'}
      </p>
    </div>
  );
}

export default function Index({ grupos, filters = {} }) {
  const [search, setSearch] = useState(filters?.search || '');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [grupoToDelete, setGrupoToDelete] = useState(null);

  const handleSearch = (e) => {
    e.preventDefault();
    router.get(route('grupos.index'), { search }, {
      preserveState: true,
      replace: true,
    });
  };

  const clearSearch = () => {
    setSearch('');
    router.get(route('grupos.index'), {}, {
      preserveState: true,
      replace: true,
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
        },
      });
    }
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
            'Actualizado',
            `${nuevoValor ? 'Fichas visibles' : 'Fichas ocultas'} para ${grupo.nombre}`
          );
        },
        onError: () => {
          showError('Error', 'No se pudo actualizar el acceso a fichas.');
        },
      }
    );
  };

  const handleToggleActivo = (grupo) => {
    const nuevoValor = !grupo.activo;

    router.patch(
      route('grupos.toggle-status', grupo.id),
      {},
      {
        preserveState: true,
        preserveScroll: true,
        only: ['grupos'],
        onSuccess: () => {
          showSuccess(
            'Actualizado',
            `Grupo ${nuevoValor ? 'activado' : 'desactivado'}: ${grupo.nombre}`
          );
        },
        onError: () => {
          showError('Error', 'No se pudo cambiar el estado del grupo.');
        },
      }
    );
  };

  const hasResults = grupos.data.length > 0;

  return (
    <AuthenticatedLayout>
      <Head title="Grupos" />

      <div className="px-3 py-5 sm:px-4 md:px-6 sm:py-6">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-xl font-bold text-red-600 sm:text-2xl">Gestión de Grupos</h1>
            <Link href={route('grupos.create')} className="w-full sm:w-auto">
              <PrimaryButton size="lg" className="w-full gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500 sm:w-auto">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Nuevo grupo
              </PrimaryButton>
            </Link>
          </div>

          <Card>
            <div className="p-4 sm:p-5">
              <form onSubmit={handleSearch} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto] sm:gap-3">
                <TextInput
                  type="text"
                  placeholder="Buscar por grupo, código, paquete o encargado..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full"
                />
                <div className="flex gap-2">
                  <PrimaryButton type="submit" className="flex-1 justify-center sm:flex-none">
                    Buscar
                  </PrimaryButton>
                  {search && (
                    <SecondaryButton
                      type="button"
                      onClick={clearSearch}
                      className="flex-1 justify-center normal-case tracking-normal text-sm sm:flex-none"
                    >
                      Limpiar
                    </SecondaryButton>
                  )}
                </div>
              </form>

              {/* Móvil: tarjetas */}
              <div className="space-y-3 lg:hidden">
                {hasResults ? (
                  grupos.data.map((grupo) => (
                    <GrupoCard
                      key={grupo.id}
                      grupo={grupo}
                      onToggleActivo={handleToggleActivo}
                      onToggleVerFichas={handleToggleVerFichas}
                      onDelete={confirmDelete}
                    />
                  ))
                ) : (
                  <EmptyState search={search} />
                )}
              </div>

              {/* Escritorio: tabla compacta (overflow visible para que el menú no se recorte) */}
              <div className="hidden lg:block overflow-visible rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Grupo</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Código</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Paquete</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Fechas</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Participantes</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">SG</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Estado</th>
                      <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Fichas</th>
                      <th className="px-3 py-2 text-center text-xs font-medium uppercase tracking-wide text-gray-500">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {hasResults ? (
                      grupos.data.map((grupo, index) => (
                        <tr key={grupo.id} className="hover:bg-gray-50/80">
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-gray-900">{grupo.nombre}</p>
                            <p className="text-xs text-gray-500">{tipoViajeLabel(grupo.tipo_viaje)}</p>
                          </td>
                          <td className="px-3 py-2.5">
                            <GrupoCodigo codigo={grupo.codigo} />
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="text-gray-900">{grupo.paquete?.nombre || '—'}</p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-gray-700">
                            {formatDateRange(grupo.fecha_inicio, grupo.fecha_fin)}
                          </td>
                          <td className="px-3 py-2.5">
                            <ParticipantesStat grupo={grupo} />
                          </td>
                          <td className="px-3 py-2.5 text-gray-700">{grupo.subgrupos_count ?? 0}</td>
                          <td className="px-3 py-2.5">
                            <TableSwitch
                              checked={grupo.activo}
                              onChange={() => handleToggleActivo(grupo)}
                              ariaLabel={grupo.activo ? 'Desactivar grupo' : 'Activar grupo'}
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <TableSwitch
                              checked={grupo.ver_fichas}
                              onChange={() => handleToggleVerFichas(grupo)}
                              activeClass="bg-green-600"
                              ariaLabel={grupo.ver_fichas ? 'Ocultar fichas' : 'Mostrar fichas'}
                            />
                          </td>
                          <td className="relative overflow-visible px-3 py-2.5 text-center">
                            <GrupoActionsMenu
                              grupo={grupo}
                              onDelete={confirmDelete}
                              dropUp={index >= grupos.data.length - 2}
                            />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9}>
                          <EmptyState search={search} />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {grupos.links && grupos.links.length > 3 && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-gray-600">
                    {grupos.from}–{grupos.to} de {grupos.total}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {grupos.links.map((link, index) => {
                      if (link.url === null) {
                        return (
                          <span
                            key={index}
                            className="cursor-not-allowed rounded-lg px-3 py-1.5 text-xs text-gray-400"
                            dangerouslySetInnerHTML={{ __html: link.label }}
                          />
                        );
                      }

                      return (
                        <Link
                          key={index}
                          href={link.url}
                          className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                            link.active
                              ? 'border-red-600 bg-red-600 text-white'
                              : 'border-gray-300 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50'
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

      <Modal show={showDeleteModal} onClose={() => setShowDeleteModal(false)}>
        <div className="rounded-xl bg-white p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-gray-900">Eliminar grupo</h2>
          <p className="mt-2 text-sm text-gray-600">
            ¿Eliminar <span className="font-medium text-gray-900">{grupoToDelete?.nombre}</span>? Esta acción no se puede deshacer.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
            <SecondaryButton onClick={() => setShowDeleteModal(false)} className="normal-case tracking-normal text-sm">
              Cancelar
            </SecondaryButton>
            <DangerButton onClick={deleteGrupo} className="bg-red-600 hover:bg-red-700 focus:ring-red-500">
              Eliminar
            </DangerButton>
          </div>
        </div>
      </Modal>
    </AuthenticatedLayout>
  );
}
