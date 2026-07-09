import React, { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import HijoTypeahead from '@/Components/HijoTypeahead';
import { showError, showSuccess } from '../../utils/swal';

export const tipoOptions = ['Correa', 'Sin correa', 'Con hueco'];

const emptyCreate = {
  nombre: 'Correa',
  cantidad: '1',
};

function createFormData() {
  return emptyCreate;
}

function editFormData(pulsera) {
  return {
    nombre: pulsera.nombre || '',
    estado: String(pulsera.estado || 1),
    hijo_id: pulsera.hijo_id ? String(pulsera.hijo_id) : '',
  };
}

export const estadoLabels = {
  1: 'Disponible',
  2: 'Asignado',
  3: 'Perdido',
  4: 'Bloqueado',
  5: 'Dañado',
};

export default function PulseraFormModal({ show, pulsera = null, hijos = [], onClose }) {
  const isEditing = Boolean(pulsera);
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(
    isEditing ? editFormData(pulsera) : createFormData()
  );

  useEffect(() => {
    setData(isEditing ? editFormData(pulsera) : createFormData());
    clearErrors();
  }, [pulsera, show]);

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
        if (isEditing) {
          showSuccess('Pulsera actualizada', 'Los cambios fueron guardados exitosamente.');
        } else {
          const count = Number(data.cantidad) || 1;
          showSuccess(
            'Pulseras creadas',
            `Se registraron ${count} pulsera${count === 1 ? '' : 's'} NFC.`
          );
        }
        closeModal();
      },
      onError: () => showError('Datos inválidos'),
    };

    if (isEditing) {
      put(route('pulseras-nfc.update', pulsera.id), options);
      return;
    }

    post(route('pulseras-nfc.store'), options);
  };

  const handleHijoChange = (hijo) => {
    setData('hijo_id', hijo ? hijo.id : '');
  };

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Editar Pulsera NFC' : 'Registrar Pulseras NFC'}
          </h2>
          
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {isEditing ? (
              <>
                <div>
                  <InputLabel htmlFor="pulsera-nombre" value="Nombre" />
                  <TextInput
                    id="pulsera-nombre"
                    type="text"
                    value={data.nombre}
                    onChange={(e) => setData('nombre', e.target.value)}
                    className="mt-1 block w-full"
                    required
                  />
                  <InputError message={errors.nombre} className="mt-2" />
                </div>

                <div>
                  <InputLabel htmlFor="pulsera-estado" value="Estado" />
                  <select
                    id="pulsera-estado"
                    value={data.estado}
                    onChange={(e) => setData('estado', e.target.value)}
                    className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                    required
                  >
                    {Object.entries(estadoLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <InputError message={errors.estado} className="mt-2" />
                </div>

                <div className="md:col-span-2">
                  <InputLabel htmlFor="pulsera-hijo" value="Hijo asignado" />
                  <HijoTypeahead
                    hijos={hijos}
                    value={data.hijo_id}
                    onChange={handleHijoChange}
                    error={errors.hijo_id}
                    placeholder="Buscar hijo por nombre o documento..."
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Deja el campo vacío para quitar la asignación del hijo.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <InputLabel htmlFor="pulsera-tipo" value="Tipo" />
                  <select
                    id="pulsera-tipo"
                    value={data.nombre}
                    onChange={(e) => setData('nombre', e.target.value)}
                    className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                    required
                  >
                    {tipoOptions.map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {tipo}
                      </option>
                    ))}
                  </select>
                  <InputError message={errors.nombre} className="mt-2" />
                </div>

                <div>
                  <InputLabel htmlFor="pulsera-cantidad" value="Cantidad" />
                  <TextInput
                    id="pulsera-cantidad"
                    type="number"
                    min="1"
                    max="500"
                    value={data.cantidad}
                    onChange={(e) => setData('cantidad', e.target.value)}
                    className="mt-1 block w-full"
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">Máximo 500 pulseras por registro.</p>
                  <InputError message={errors.cantidad} className="mt-2" />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
          <SecondaryButton type="button" onClick={closeModal}>
            Cancelar
          </SecondaryButton>
          <PrimaryButton type="submit" disabled={processing}>
            {processing ? 'Guardando...' : isEditing ? 'Actualizar' : 'Registrar'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
