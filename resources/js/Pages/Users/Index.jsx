import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showDelete, showError, showSuccess } from '../../utils/swal';
import UserFormModal, { roleLabels } from './UserFormModal';

const documentTypes = {
  1: 'DNI',
  2: 'Carnet de extranjería',
  3: 'Pasaporte',
};

function pageLabel(label) {
  return label
    .replace('&laquo; Previous', 'Anterior')
    .replace('Next &raquo;', 'Siguiente');
}

function roleBadgeClass(role) {
  const classes = {
    1: 'bg-green-100 text-green-800 border-green-200',
    2: 'bg-red-100 text-red-800 border-red-200',
    3: 'bg-blue-100 text-blue-800 border-blue-200',
    4: 'bg-purple-100 text-purple-800 border-purple-200',
  };

  return classes[role] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function RoleBadge({ role }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${roleBadgeClass(role)}`}>
      {roleLabels[role] || 'Sin rol'}
    </span>
  );
}

function StatusBadge({ active }) {
  return active ? (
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
}

const compactSelectClass =
  'h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-900 shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500';

const toolbarInputClass =
  '!h-10 !py-2 !px-3 !rounded-lg !bg-white w-full min-w-0 flex-1 text-sm shadow-sm focus:!ring-red-500 focus:!border-red-500 placeholder-gray-400';

function isEstadoFilter(value) {
  return value === 0 || value === 1 || value === '0' || value === '1';
}

export default function Index({ users, filters, authUserId }) {
  const [searchInput, setSearchInput] = useState(filters.search || '');
  const [rol, setRol] = useState(filters.rol ? String(filters.rol) : '');
  const [estado, setEstado] = useState(isEstadoFilter(filters.estado) ? String(filters.estado) : '');
  const [showUserModal, setShowUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const buildQuery = ({
    search = filters.search || '',
    rol: nextRol = rol,
    estado: nextEstado = estado,
  } = {}) => {
    const query = {
      search,
      rol: nextRol,
      estado: nextEstado,
    };

    Object.keys(query).forEach((key) => {
      if (query[key] === '' || query[key] === null || query[key] === undefined) {
        delete query[key];
      }
    });

    return query;
  };

  const hasActiveFilters = Boolean(filters.search || filters.rol || isEstadoFilter(filters.estado));

  const navigateWithQuery = (query) => {
    router.get(route('users.index'), query, {
      preserveState: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    navigateWithQuery(buildQuery({ search: searchInput }));
  };

  const handleRolChange = (e) => {
    const value = e.target.value;
    setRol(value);
    navigateWithQuery(buildQuery({ rol: value }));
  };

  const handleEstadoChange = (e) => {
    const value = e.target.value;
    setEstado(value);
    navigateWithQuery(buildQuery({ estado: value }));
  };

  const clearFilters = () => {
    setSearchInput('');
    setRol('');
    setEstado('');
    navigateWithQuery({});
  };

  const confirmDelete = async (user) => {
    const result = await showDelete(
      `¿Eliminar a "${user.name}"?`,
      'Se eliminarán también sus hijos, inscripciones y notificaciones asociadas.'
    );

    if (result.isConfirmed) {
      router.delete(route('users.destroy', user.id), {
        onSuccess: () => showSuccess('Usuario eliminado', 'El usuario fue eliminado exitosamente.'),
        onError: () => showError('Error', 'No se pudo eliminar el usuario.'),
      });
    }
  };

  const openCreateModal = () => {
    setSelectedUser(null);
    setShowUserModal(true);
  };

  const openEditModal = (user) => {
    setSelectedUser(user);
    setShowUserModal(true);
  };

  const closeUserModal = () => {
    setShowUserModal(false);
    setSelectedUser(null);
  };

  return (
    <AuthenticatedLayout>
      <Head title="Usuarios" />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">Gestión de Usuarios</h2>
            <PrimaryButton
              type="button"
              size="lg"
              onClick={openCreateModal}
              className="w-full sm:w-auto gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Crear Nuevo Usuario
            </PrimaryButton>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-4 sm:px-6 md:px-8 py-5 sm:py-6 md:py-8">
              <div className="mb-5 sm:mb-8">
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:shrink-0">
                      <select
                        value={rol}
                        onChange={handleRolChange}
                        className={`${compactSelectClass} w-full sm:w-32`}
                        aria-label="Filtrar por rol"
                      >
                        <option value="">Rol</option>
                        {Object.entries(roleLabels).map(([value, label]) => (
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
                        {[['1', 'Activo'], ['0', 'Inactivo']].map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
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
                        placeholder="Buscar por nombre, correo, teléfono o documento..."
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
                {users.data.length > 0 ? (
                  <ul className="space-y-3">
                    {users.data.map((user) => (
                      <li key={user.id}>
                        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-gray-900">{user.name}</div>
                              <div className="mt-1">
                                <StatusBadge active={user.estado} />
                              </div>
                            </div>
                            <RoleBadge role={user.rol} />
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-2">
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Contacto</span>
                              <span className="font-medium text-gray-900">{user.email}</span>
                              <span className="block text-gray-600">{user.phone}</span>
                            </div>
                            <div className="text-sm">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Documento</span>
                              <span className="font-medium text-gray-900">
                                {documentTypes[user.tipo_doc] || 'Documento'} {user.dni}
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(user)}
                              className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-[#b9272d] transition-colors hover:bg-red-50 hover:text-[#8f252a]"
                              title="Editar usuario"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>

                            <button
                              type="button"
                              disabled={user.id === authUserId}
                              onClick={() => confirmDelete(user)}
                              className="inline-flex items-center justify-center h-10 px-3 rounded-lg text-red-700 hover:text-red-800 hover:bg-red-50 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                              title="Eliminar usuario"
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
                      {hasActiveFilters ? 'No se encontraron usuarios' : 'No hay usuarios registrados'}
                    </p>
                    <p className="text-sm">
                      {hasActiveFilters ? 'Intente con otros filtros o términos de búsqueda.' : 'Comience creando su primer usuario.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nombre</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rol</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contacto</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Documento</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {users.data.length > 0 ? (
                      users.data.map((user) => (
                        <tr key={user.id} className="hover:bg-gray-50 transition-colors duration-150">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{user.name}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <RoleBadge role={user.rol} />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <StatusBadge active={user.estado} />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{user.email}</div>
                            <div className="text-sm text-gray-500">{user.phone}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">{documentTypes[user.tipo_doc] || 'Documento'}</div>
                            <div className="text-sm text-gray-500">{user.dni}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(user)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#b9272d] transition-colors duration-200 hover:bg-red-50 hover:text-[#8f252a]"
                                title="Editar usuario"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>

                              <button
                                type="button"
                                disabled={user.id === authUserId}
                                onClick={() => confirmDelete(user)}
                                className="inline-flex items-center justify-center w-9 h-9 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40"
                                title="Eliminar usuario"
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
                        <td colSpan="6" className="px-6 py-10 text-center text-gray-500">
                          No se encontraron usuarios.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {users.links.length > 3 && (
                <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-600">
                    Mostrando {users.from} a {users.to} de {users.total} usuarios
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {users.links.map((link, index) => (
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

      <UserFormModal
        show={showUserModal}
        user={selectedUser}
        onClose={closeUserModal}
      />
    </AuthenticatedLayout>
  );
}
