import React, { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import GrupoTypeahead from '@/Components/GrupoTypeahead';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import SelectInput from '@/Components/SelectInput';
import TextInput from '@/Components/TextInput';
import TextareaInput from '@/Components/TextareaInput';
import { showError, showSuccess } from '../../utils/swal';

const emptyPago = {
  grupo_id: '',
  tipo_proveedor: 'bus',
  nombre_proveedor: '',
  numero_cuota: '',
  estado: '2',
  monto: '',
  moneda: 'PEN',
  fecha_vencimiento: '',
  observaciones: '',
};

function formData(pago) {
  if (!pago) {
    return emptyPago;
  }

  return {
    grupo_id: pago.grupo_id ? String(pago.grupo_id) : '',
    tipo_proveedor: pago.tipo_proveedor || 'bus',
    nombre_proveedor: pago.nombre_proveedor || '',
    numero_cuota: pago.numero_cuota ? String(pago.numero_cuota) : '',
    estado: pago.estado ? String(pago.estado) : '2',
    monto: pago.monto ?? '',
    moneda: pago.moneda || 'PEN',
    fecha_vencimiento: pago.fecha_vencimiento || '',
    observaciones: pago.observaciones || '',
  };
}

export const tipoProveedorLabels = {
  bus: 'Bus',
  aerolinea: 'Aerolínea',
};

export const prioridadLabels = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export const estadoLabels = {
  1: 'Pagado',
  2: 'No pagado',
};

export default function PagoFormModal({ show, pago = null, grupos = [], onClose }) {
  const isEditing = Boolean(pago);
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(formData(pago));

  useEffect(() => {
    setData(formData(pago));
    clearErrors();
  }, [pago, show]);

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
          isEditing ? 'Pago actualizado' : 'Pago creado',
          isEditing ? 'Los cambios fueron guardados exitosamente.' : 'El pago fue registrado exitosamente.'
        );
        closeModal();
      },
      onError: () => showError('Datos inválidos'),
    };

    if (isEditing) {
      put(route('pagos.update', pago.id), options);
      return;
    }

    post(route('pagos.store'), options);
  };

  const handleGrupoChange = (grupo) => {
    setData('grupo_id', grupo ? String(grupo.id) : '');
  };

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Editar Pago' : 'Registrar Pago'}
          </h2>
          <p className="text-sm text-gray-500">
            {isEditing ? 'Actualiza los datos del pago seleccionado.' : 'Registra un nuevo pago para un grupo.'}
          </p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <InputLabel htmlFor="pago-grupo" value="Grupo" />
              <GrupoTypeahead
                grupos={grupos}
                value={data.grupo_id}
                onChange={handleGrupoChange}
                error={errors.grupo_id}
                placeholder="Buscar grupo por nombre o paquete..."
              />
            </div>

            <div>
              <InputLabel htmlFor="pago-tipo-proveedor" value="Tipo proveedor" />
              <SelectInput
                id="pago-tipo-proveedor"
                value={data.tipo_proveedor}
                onChange={(e) => setData('tipo_proveedor', e.target.value)}
                className="mt-1 block w-full"
                required
              >
                {Object.entries(tipoProveedorLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectInput>
              <InputError message={errors.tipo_proveedor} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-nombre-proveedor" value="Nombre proveedor" />
              <TextInput
                id="pago-nombre-proveedor"
                type="text"
                value={data.nombre_proveedor}
                onChange={(e) => setData('nombre_proveedor', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.nombre_proveedor} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-numero-cuota" value="Numero de cuota" />
              <TextInput
                id="pago-numero-cuota"
                type="number"
                min="1"
                value={data.numero_cuota}
                onChange={(e) => setData('numero_cuota', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.numero_cuota} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-estado" value="Estado" />
              <SelectInput
                id="pago-estado"
                value={data.estado}
                onChange={(e) => setData('estado', e.target.value)}
                className="mt-1 block w-full"
                required
              >
                {Object.entries(estadoLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectInput>
              <InputError message={errors.estado} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-monto" value="Monto" />
              <TextInput
                id="pago-monto"
                type="number"
                min="0"
                step="0.01"
                value={data.monto}
                onChange={(e) => setData('monto', e.target.value)}
                className="mt-1 block w-full"
                required
              />
              <InputError message={errors.monto} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-moneda" value="Moneda" />
              <TextInput
                id="pago-moneda"
                type="text"
                maxLength={10}
                value={data.moneda}
                onChange={(e) => setData('moneda', e.target.value.toUpperCase())}
                className="mt-1 block w-full"
                required
              />
              <p className="mt-1 text-xs text-gray-500">Ejemplo: PEN, USD, EUR.</p>
              <InputError message={errors.moneda} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-fecha-vencimiento" value="Fecha vencimiento" />
              <TextInput
                id="pago-fecha-vencimiento"
                type="date"
                value={data.fecha_vencimiento}
                onChange={(e) => setData('fecha_vencimiento', e.target.value)}
                className="mt-1 block w-full"
                required
              />
          
              <InputError message={errors.fecha_vencimiento} className="mt-2" />
            </div>

            <div className="md:col-span-2">
              <InputLabel htmlFor="pago-observaciones" value="Observaciones" />
              <TextareaInput
                id="pago-observaciones"
                value={data.observaciones}
                onChange={(e) => setData('observaciones', e.target.value)}
                className="mt-1 block w-full"
                rows={4}
              />
              <InputError message={errors.observaciones} className="mt-2" />
            </div>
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
