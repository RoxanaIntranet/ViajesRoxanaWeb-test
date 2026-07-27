import React, { useEffect, useState } from 'react';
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
import {
  compressImageToMaxSize,
  readFileAsDataUrl,
  VOUCHER_MAX_BYTES,
} from '@/utils/compressImageToMaxSize';
import { showError, showSuccess } from '../../utils/swal';

const emptyPago = {
  grupo_id: '',
  proveedor_id: '',
  usuario_asignado_id: '',
  numero_cuota: '',
  estado: '2',
  monto: '',
  moneda: 'PEN',
  fecha_vencimiento: '',
  nombre_banco: '',
  observaciones: '',
  voucher: null,
};

function formData(pago) {
  if (!pago) {
    return emptyPago;
  }

  return {
    grupo_id: pago.grupo_id ? String(pago.grupo_id) : '',
    proveedor_id: pago.proveedor_id ? String(pago.proveedor_id) : '',
    usuario_asignado_id: pago.usuario_asignado_id ? String(pago.usuario_asignado_id) : '',
    numero_cuota: pago.numero_cuota ? String(pago.numero_cuota) : '',
    estado: pago.estado ? String(pago.estado) : '2',
    monto: pago.monto ?? '',
    moneda: pago.moneda || 'PEN',
    fecha_vencimiento: pago.fecha_vencimiento || '',
    nombre_banco: pago.nombre_banco || '',
    observaciones: pago.observaciones || '',
    voucher: null,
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

function proveedorOptionLabel(proveedor) {
  const tipo = tipoProveedorLabels[proveedor.tipo] || proveedor.tipo;
  return `${proveedor.nombre} (${tipo})`;
}

function isPdfFile(file) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export default function PagoFormModal({
  show,
  pago = null,
  grupos = [],
  proveedores = [],
  usuariosAsignables = [],
  onClose,
}) {
  const isEditing = Boolean(pago);
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(formData(pago));
  const [compressingVoucher, setCompressingVoucher] = useState(false);
  const [voucherPreview, setVoucherPreview] = useState(null);

  useEffect(() => {
    setData(formData(pago));
    clearErrors();
    setVoucherPreview(null);
    setCompressingVoucher(false);
  }, [pago, show]);

  const closeModal = () => {
    reset();
    clearErrors();
    setVoucherPreview(null);
    setCompressingVoucher(false);
    onClose();
  };

  const submitOptions = {
    preserveScroll: true,
    forceFormData: true,
    onSuccess: () => {
      showSuccess(
        isEditing ? 'Pago actualizado' : 'Pago creado',
        isEditing ? 'Los cambios fueron guardados exitosamente.' : 'El pago fue registrado exitosamente.'
      );
      closeModal();
    },
    onError: () => showError('Datos inválidos'),
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (compressingVoucher) {
      showError('Voucher en proceso', 'Espera a que termine la optimización de la imagen antes de guardar.');
      return;
    }

    if (isEditing) {
      put(route('pagos.update', pago.id), submitOptions);
      return;
    }

    post(route('pagos.store'), submitOptions);
  };

  const handleGrupoChange = (grupo) => {
    setData('grupo_id', grupo ? String(grupo.id) : '');
  };

  const handleVoucherChange = async (e) => {
    const file = e.target.files?.[0];

    if (!file) {
      setData('voucher', null);
      setVoucherPreview(null);
      return;
    }

    if (isPdfFile(file)) {
      if (file.size > VOUCHER_MAX_BYTES) {
        showError('Archivo muy pesado', 'El PDF no puede superar 5 MB.');
        e.target.value = '';
        return;
      }

      setData('voucher', file);
      setVoucherPreview(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      showError('Formato no válido', 'El voucher debe ser JPG, PNG o PDF.');
      e.target.value = '';
      return;
    }

    setCompressingVoucher(true);

    try {
      const optimizedFile = await compressImageToMaxSize(file, {
        maxBytes: VOUCHER_MAX_BYTES,
        fileNameBase: file.name.replace(/\.[^/.]+$/, '') || 'voucher',
        maxSizeLabel: '5 MB',
      });
      const previewUrl = await readFileAsDataUrl(optimizedFile);

      setData('voucher', optimizedFile);
      setVoucherPreview(previewUrl);
    } catch (error) {
      setData('voucher', null);
      setVoucherPreview(null);
      showError('Error con el voucher', error.message || 'No se pudo procesar la imagen seleccionada.');
      e.target.value = '';
    } finally {
      setCompressingVoucher(false);
    }
  };

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Editar Pago' : 'Registrar Pago'}
          </h2>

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
              <InputLabel htmlFor="pago-proveedor" value="Proveedor" />
              <SelectInput
                id="pago-proveedor"
                value={data.proveedor_id}
                onChange={(e) => setData('proveedor_id', e.target.value)}
                className="mt-1 block w-full"
                required
              >
                <option value="">Seleccionar proveedor</option>
                {proveedores.map((proveedor) => (
                  <option key={proveedor.id} value={proveedor.id}>
                    {proveedorOptionLabel(proveedor)}
                  </option>
                ))}
              </SelectInput>
              {proveedores.length === 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  No hay proveedores activos. Regístralos en la base de datos hasta tener el módulo de proveedores.
                </p>
              )}
              <InputError message={errors.proveedor_id} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-usuario-asignado" value="Asignar usuario" />
              <SelectInput
                id="pago-usuario-asignado"
                value={data.usuario_asignado_id}
                onChange={(e) => setData('usuario_asignado_id', e.target.value)}
                className="mt-1 block w-full"
              >
                <option value="">Sin asignar</option>
                {usuariosAsignables.map((usuario) => (
                  <option key={usuario.id} value={usuario.id}>
                    {usuario.name}
                  </option>
                ))}
              </SelectInput>
              <InputError message={errors.usuario_asignado_id} className="mt-2" />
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

            <div>
              <InputLabel htmlFor="pago-nombre-banco" value="Nombre del banco" />
              <TextInput
                id="pago-nombre-banco"
                type="text"
                value={data.nombre_banco}
                onChange={(e) => setData('nombre_banco', e.target.value)}
                className="mt-1 block w-full"
                placeholder="Ej. BCP, BBVA, Interbank..."
              />
              <InputError message={errors.nombre_banco} className="mt-2" />
            </div>

            <div>
              <InputLabel htmlFor="pago-voucher" value="Voucher" />
              <input
                id="pago-voucher"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={handleVoucherChange}
                disabled={compressingVoucher}
                className="mt-1 block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-red-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-red-700 hover:file:bg-red-100 disabled:opacity-60"
              />
              <p className="mt-1 text-xs text-gray-500">
                JPG, PNG, PDF.
              </p>
              {compressingVoucher && (
                <p className="mt-1 text-xs text-amber-600">Optimizando imagen del voucher...</p>
              )}
              {voucherPreview && (
                <div className="mt-2">
                  <img
                    src={voucherPreview}
                    alt="Vista previa del voucher"
                    className="max-h-40 rounded-lg border border-gray-200 object-contain"
                  />
                </div>
              )}
              {isEditing && pago?.voucher_path && !data.voucher && (
                <a
                  href={`/${pago.voucher_path}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm text-red-600 hover:text-red-700"
                >
                  Ver voucher actual
                </a>
              )}
              <InputError message={errors.voucher} className="mt-2" />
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
          <PrimaryButton type="submit" disabled={processing || compressingVoucher}>
            {processing ? 'Guardando...' : isEditing ? 'Actualizar' : 'Registrar'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
