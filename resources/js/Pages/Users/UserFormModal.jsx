import React, { useEffect } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showError, showSuccess } from '../../utils/swal';

const emptyUser = {
  name: '',
  email: '',
  phone: '',
  tipo_doc: '1',
  dni: '',
  password: '',
  password_confirmation: '',
  rol: '1',
  estado: true,
  privacy_policy_accepted: false,
  terms_accepted: false,
  marketing_accepted: false,
};

function formData(user) {
  if (!user) {
    return emptyUser;
  }

  return {
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    tipo_doc: String(user.tipo_doc || 1),
    dni: user.dni || '',
    password: '',
    password_confirmation: '',
    rol: String(user.rol || 1),
    estado: user.estado ?? true,
    privacy_policy_accepted: Boolean(user.privacy_policy_accepted),
    terms_accepted: Boolean(user.terms_accepted),
    marketing_accepted: Boolean(user.marketing_accepted),
  };
}

export const roleLabels = {
  1: 'Padre',
  2: 'Admin',
  3: 'TC',
  4: 'Doctor',
};

export default function UserFormModal({ show, user = null, onClose }) {
  const authUser = usePage().props.auth.user;
  const isEditing = Boolean(user);
  const isCurrentUser = isEditing && authUser.id === user.id;
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(formData(user));

  useEffect(() => {
    setData(formData(user));
    clearErrors();
  }, [user, show]);

  const closeModal = () => {
    reset();
    clearErrors();
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const options = {
      preserveScroll: true,
      onSuccess: () => {
        showSuccess(
          isEditing ? 'Usuario actualizado' : 'Usuario creado',
          isEditing ? 'Los cambios fueron guardados exitosamente.' : 'El usuario fue creado exitosamente.'
        );
        closeModal();
      },
      onError: () => showError('Error', 'Revisa los datos ingresados.'),
    };

    if (isEditing) {
      put(route('users.update', user.id), options);
      return;
    }

    post(route('users.store'), options);
  };

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Editar Usuario' : 'Crear Usuario'}
          </h2>
          <p className="text-sm text-gray-500">
            {isEditing ? 'Actualiza los datos principales del usuario.' : 'Registra un nuevo usuario del sistema.'}
          </p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <InputLabel htmlFor="user-name" value="Nombre completo" />
              <TextInput
                id="user-name"
                type="text"
                value={data.name}
                onChange={(e) => setData('name', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.name} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-email" value="Correo electrónico" />
              <TextInput
                id="user-email"
                type="email"
                value={data.email}
                onChange={(e) => setData('email', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.email} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-phone" value="Teléfono (9 dígitos)" />
              <TextInput
                id="user-phone"
                type="text"
                value={data.phone}
                onChange={(e) => setData('phone', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.phone} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-rol" value="Rol" />
              <select
                id="user-rol"
                value={data.rol}
                onChange={(e) => setData('rol', e.target.value)}
                disabled={isCurrentUser}
                className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500 disabled:bg-gray-100 disabled:text-gray-500"
                required
              >
                <option value="1">Padre</option>
                <option value="2">Admin</option>
                <option value="3">TC</option>
                <option value="4">Doctor</option>
              </select>
              {isCurrentUser && (
                <p className="mt-1 text-xs text-gray-500">
                  No puedes cambiar tu propio rol desde este formulario.
                </p>
              )}
              <InputError message={errors.rol} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-estado" value="Estado" />
              <select
                id="user-estado"
                value={data.estado ? '1' : '0'}
                onChange={(e) => setData('estado', e.target.value === '1')}
                className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                required
              >
                <option value="1">Activo</option>
                <option value="0">Inactivo</option>
              </select>
              <InputError message={errors.estado} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-tipo-doc" value="Tipo de documento" />
              <select
                id="user-tipo-doc"
                value={data.tipo_doc}
                onChange={(e) => setData('tipo_doc', e.target.value)}
                className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                required
              >
                <option value="1">DNI</option>
                <option value="2">Carnet de extranjería</option>
                <option value="3">Pasaporte</option>
              </select>
              <InputError message={errors.tipo_doc} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-dni" value="Número de documento" />
              <TextInput
                id="user-dni"
                type="text"
                value={data.dni}
                onChange={(e) => setData('dni', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.dni} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-password" value={isEditing ? 'Nueva contraseña' : 'Contraseña'} />
              <TextInput
                id="user-password"
                type="password"
                value={data.password}
                onChange={(e) => setData('password', e.target.value)}
                className="mt-1 block w-full"
                autoComplete="new-password"
                required={!isEditing}
              />
              {isEditing && (
                <p className="mt-1 text-xs text-gray-500">Déjala vacía si no deseas cambiarla.</p>
              )}
              <InputError message={errors.password} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="user-password-confirmation" value="Confirmar contraseña" />
              <TextInput
                id="user-password-confirmation"
                type="password"
                value={data.password_confirmation}
                onChange={(e) => setData('password_confirmation', e.target.value)}
                className="mt-1 block w-full"
                autoComplete="new-password"
                required={!isEditing}
              />
            </div>
          </div>

        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
          <SecondaryButton type="button" onClick={closeModal}>
            Cancelar
          </SecondaryButton>
          <PrimaryButton type="submit" disabled={processing}>
            {processing ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
