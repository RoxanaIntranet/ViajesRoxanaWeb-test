import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import SelectInput from '@/Components/SelectInput';
import TextareaInput from '@/Components/TextareaInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import Modal from '@/Components/Modal';
import Card from '@/Components/Card';
import ToggleSwitch from '@/Components/ToggleSwitch';
import { formatDateRange } from '@/utils/dateUtils';
import { showDelete, showSuccess, showError } from '@/utils/swal';

const tiposEncargado = [
  { value: 'directiva', label: 'Directiva' },
  { value: 'padre', label: 'Padre' },
  { value: 'Jefe', label: 'Jefe' },
  { value: 'Colegio', label: 'Colegio' },
  { value: 'director', label: 'Director' },
  { value: 'otro', label: 'Otro' }
];

const getTipoEncargadoLabel = (tipo) => tiposEncargado.find((t) => t.value === tipo)?.label || tipo;

// Estilos compactos y uniformes para el modal
const fieldClass = '!py-2 !px-3 !rounded-lg text-sm focus:!ring-red-500 focus:!border-red-500';

const getStatusBadge = (activo) =>
  activo ? (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
      Activo
    </span>
  ) : (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
      Inactivo
    </span>
  );

const capacidadTopeSubgrupo = (disponible) => {
  const tope = Math.max(0, Number(disponible) || 0);
  if (tope < 1) return 1;
  return Math.min(10, tope);
};

const clampCapacidad = (valor, disponible) => {
  const parsed = parseInt(valor, 10);
  if (Number.isNaN(parsed)) return '';
  const tope = Math.max(0, Number(disponible) || 0);
  if (tope < 1) return 1;
  return Math.min(Math.max(parsed, 1), tope);
};

export default function ShowSubgrupos({ grupo, tourCoordinadores = [] }) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const subgrupos = grupo.subgrupos || [];
  const capacidadGrupo = grupo.capacidad || 1;
  const capacidadAsignada = subgrupos.reduce(
    (suma, subgrupo) => suma + (Number(subgrupo.capacidad_maxima) || 0),
    0
  );
  const capacidadDisponible = Math.max(0, capacidadGrupo - capacidadAsignada);
  const puedeCrearSubgrupo = capacidadDisponible > 0;
  const capacidadExcedida = capacidadAsignada > capacidadGrupo;

  const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
    grupo_id: grupo.id,
    return_to_grupo: true,
    tc_id: '',
    nombre: '',
    descripcion: '',
    tipo_encargado_principal: 'padre',
    nombre_encargado_principal: '',
    celular_encargado_principal: '',
    email_encargado_principal: '',
    capacidad_maxima: capacidadTopeSubgrupo(capacidadDisponible),
    activo: true,
    observaciones: '',
    url_mapa: '',
  });

  const closeModal = () => {
    setShowCreateModal(false);
    reset();
    clearErrors();
  };

  const handleCreate = (e) => {
    e.preventDefault();
    post(route('subgrupos.store'), {
      preserveScroll: true,
      onSuccess: () => {
        closeModal();
        showSuccess('¡Creado!', 'El subgrupo ha sido creado exitosamente.');
      },
    });
  };

  const confirmDelete = async (subgrupo) => {
    const result = await showDelete(
      `¿Eliminar subgrupo "${subgrupo.nombre}"?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('subgrupos.destroy', subgrupo.id), {
        data: { return_to_grupo: grupo.id },
        preserveScroll: true,
        onSuccess: () => showSuccess('¡Eliminado!', 'El subgrupo ha sido eliminado.'),
        onError: () => showError('Error', 'No se pudo eliminar el subgrupo.'),
      });
    }
  };

  const toggleStatus = (subgrupo) => {
    router.patch(route('subgrupos.toggle-status', subgrupo.id), {
      return_to_grupo: grupo.id,
    }, {
      preserveScroll: true,
      onSuccess: () => {
        showSuccess(
          subgrupo.activo ? 'Subgrupo desactivado' : 'Subgrupo activado',
          `El subgrupo ${subgrupo.nombre} ha sido ${subgrupo.activo ? 'desactivado' : 'activado'}.`
        );
      },
      onError: () => showError('Error', 'No se pudo cambiar el estado.'),
    });
  };

  return (
    <AuthenticatedLayout>
      <Head title={`Subgrupos - ${grupo.nombre}`} />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-screen-xl mx-auto">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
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
              <h2 className="text-xl sm:text-2xl font-bold text-red-600">{grupo.nombre}</h2>
              <p className="text-sm text-gray-600">Subgrupos del grupo</p>
            </div>
            <div className="flex flex-col items-stretch sm:items-end gap-1">
              <PrimaryButton
                onClick={() => puedeCrearSubgrupo && setShowCreateModal(true)}
                disabled={!puedeCrearSubgrupo}
                className="gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Crear Subgrupo
              </PrimaryButton>
              {!puedeCrearSubgrupo && (
                <p className="text-xs text-red-600">No quedan cupos para más subgrupos.</p>
              )}
            </div>
          </div>

          {/* Info del grupo */}
          <Card className="mb-6">
            <div className="px-4 sm:px-6 py-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="block text-xs text-gray-500 uppercase mb-1">Paquete</span>
                  <span className="font-medium text-gray-900">{grupo.paquete?.nombre || '—'}</span>
                  {grupo.paquete?.destino && (
                    <span className="block text-xs text-gray-500">{grupo.paquete.destino}</span>
                  )}
                </div>
                <div>
                  <span className="block text-xs text-gray-500 uppercase mb-1">Fechas</span>
                  <span className="font-medium text-gray-900">
                    {formatDateRange(grupo.fecha_inicio, grupo.fecha_fin)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-gray-500 uppercase mb-1">Capacidad</span>
                  <span className="font-medium text-gray-900">{grupo.capacidad} personas</span>
                  <span className={`block text-xs ${capacidadExcedida ? 'text-red-600' : 'text-gray-500'}`}>
                    Subgrupos: {capacidadAsignada}/{capacidadGrupo}
                    {capacidadDisponible > 0 ? ` · quedan ${capacidadDisponible}` : ''}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-gray-500 uppercase mb-1">Estado</span>
                  {getStatusBadge(grupo.activo)}
                </div>
              </div>
            </div>
          </Card>

          {/* Tabla de subgrupos */}
          <Card className="overflow-hidden">
            <div className="px-4 sm:px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Subgrupos ({subgrupos.length})
              </h3>

              {subgrupos.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Nombre</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">TC</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Capacidad</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Encargado</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                        <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {subgrupos.map((subgrupo) => (
                        <tr key={subgrupo.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-900">{subgrupo.nombre}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{subgrupo.tc?.name || '—'}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            {subgrupo.inscripciones_count || 0}/{subgrupo.capacidad_maxima}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">
                            <div>{subgrupo.nombre_encargado_principal}</div>
                            <div className="text-xs text-gray-400">
                              {getTipoEncargadoLabel(subgrupo.tipo_encargado_principal)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <ToggleSwitch
                              id={`activo-${subgrupo.id}`}
                              checked={subgrupo.activo}
                              onChange={() => toggleStatus(subgrupo)}
                              showLabel={false}
                              showStatusText={false}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <Link
                                href={route('subgrupos.show', { subgrupo: subgrupo.id, from: 'grupo' })}
                                className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg"
                                title="Ver inscripciones"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </Link>
                              <Link
                                href={route('subgrupos.edit', subgrupo.id)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                                title="Editar"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </Link>
                              <button
                                onClick={() => confirmDelete(subgrupo)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                title="Eliminar"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-10 text-gray-500">
                  <p className="font-medium mb-1">No hay subgrupos en este grupo</p>
                  <p className="text-sm">Crea el primer subgrupo con el botón de arriba.</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Modal crear subgrupo — layout compacto */}
      <Modal show={showCreateModal} onClose={closeModal} maxWidth="2xl">
        <form onSubmit={handleCreate} className="p-4 sm:p-5 bg-white rounded-xl max-h-[85vh] overflow-y-auto">
          <h3 className="text-base font-semibold text-gray-900 mb-3">Crear Subgrupo</h3>

          <div className="space-y-3">
            {/* Fila 1: nombre, TC, capacidad, activo */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_minmax(6.5rem,auto)_auto] gap-3 items-end">
              <div>
                <InputLabel htmlFor="nombre" value="Nombre" className="mb-1 text-xs" />
                <TextInput
                  id="nombre"
                  value={data.nombre}
                  onChange={(e) => setData('nombre', e.target.value)}
                  className={fieldClass}
                  required
                />
                <InputError message={errors.nombre} className="mt-1" />
              </div>

              <div>
                <InputLabel htmlFor="tc_id" value="Tour Conductor" className="mb-1 text-xs" />
                <SelectInput
                  id="tc_id"
                  value={data.tc_id}
                  onChange={(e) => setData('tc_id', e.target.value)}
                  className={fieldClass}
                >
                  <option value="">Sin TC</option>
                  {tourCoordinadores.map((tc) => (
                    <option key={tc.id} value={tc.id}>{tc.name}</option>
                  ))}
                </SelectInput>
                <InputError message={errors.tc_id} className="mt-1" />
              </div>

              <div>
                <InputLabel htmlFor="capacidad_maxima" value={`Capacidad (máx. ${capacidadDisponible})`} className="mb-1 text-xs" />
                <TextInput
                  id="capacidad_maxima"
                  type="number"
                  min="1"
                  max={capacidadDisponible}
                  value={data.capacidad_maxima}
                  onChange={(e) => setData('capacidad_maxima', clampCapacidad(e.target.value, capacidadDisponible))}
                  className={fieldClass}
                  required
                />
                <InputError message={errors.capacidad_maxima} className="mt-1" />
              </div>

              <ToggleSwitch
                id="activo"
                checked={data.activo}
                onChange={(value) => setData('activo', value)}
              />
            </div>

            <div>
              <InputLabel htmlFor="descripcion" value="Descripción (opcional)" className="mb-1 text-xs" />
              <TextareaInput
                id="descripcion"
                value={data.descripcion}
                onChange={(e) => setData('descripcion', e.target.value)}
                className={fieldClass}
                rows="2"
              />
            </div>

            <div className="pt-2 border-t border-gray-100">
              <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">
                Encargado Principal
              </h4>

              {/* Fila 2: tipo, nombre, celular */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <InputLabel htmlFor="tipo_encargado_principal" value="Tipo" className="mb-1 text-xs" />
                  <SelectInput
                    id="tipo_encargado_principal"
                    value={data.tipo_encargado_principal}
                    onChange={(e) => setData('tipo_encargado_principal', e.target.value)}
                    className={fieldClass}
                    required
                  >
                    {tiposEncargado.map((tipo) => (
                      <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <InputLabel htmlFor="nombre_encargado_principal" value="Nombre" className="mb-1 text-xs" />
                  <TextInput
                    id="nombre_encargado_principal"
                    value={data.nombre_encargado_principal}
                    onChange={(e) => setData('nombre_encargado_principal', e.target.value)}
                    className={fieldClass}
                    required
                  />
                  <InputError message={errors.nombre_encargado_principal} className="mt-1" />
                </div>
                <div>
                  <InputLabel htmlFor="celular_encargado_principal" value="Celular" className="mb-1 text-xs" />
                  <TextInput
                    id="celular_encargado_principal"
                    value={data.celular_encargado_principal}
                    onChange={(e) => setData('celular_encargado_principal', e.target.value)}
                    className={fieldClass}
                    required
                  />
                  <InputError message={errors.celular_encargado_principal} className="mt-1" />
                </div>
                <div>
                  <InputLabel htmlFor="email_encargado_principal" value="Email(opcional)" className="mb-1 text-xs" />
                  <TextInput
                    id="email_encargado_principal"
                    value={data.email_encargado_principal}
                    onChange={(e) => setData('email_encargado_principal', e.target.value)}
                    className={fieldClass}
                  />
                  <InputError message={errors.email_encargado_principal} className="mt-1" />
                </div>
              </div>
            </div>

            <div>
              <InputLabel htmlFor="url_mapa" value="Enlace del mapa GPS (opcional)" className="mb-1 text-xs" />
              <TextInput
                id="url_mapa"
                type="url"
                value={data.url_mapa}
                onChange={(e) => setData('url_mapa', e.target.value)}
                className={fieldClass}
                placeholder="https://gps.viajesroxana.com/ui/sharing/..."
              />
              <InputError message={errors.url_mapa} className="mt-1" />
            </div>

            <div>
              <InputLabel htmlFor="observaciones" value="Observaciones (opcional)" className="mb-1 text-xs" />
              <TextareaInput
                id="observaciones"
                value={data.observaciones}
                onChange={(e) => setData('observaciones', e.target.value)}
                className={fieldClass}
                rows="2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-200">
            <SecondaryButton type="button" onClick={closeModal}>Cancelar</SecondaryButton>
            <PrimaryButton type="submit" disabled={processing} className="bg-red-600 hover:bg-red-700">
              {processing ? 'Creando...' : 'Crear Subgrupo'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </AuthenticatedLayout>
  );
}
