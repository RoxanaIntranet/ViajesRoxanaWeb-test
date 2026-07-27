import React, { useEffect, useMemo } from 'react';
import { router, useForm } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import TextareaInput from '@/Components/TextareaInput';
import { showDelete, showError, showSuccess } from '../../utils/swal';

function todayDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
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

function calcResumen(pago) {
  const total = Number(pago?.monto ?? 0);
  const pagado = (pago?.cuotas ?? []).reduce((sum, cuota) => sum + Number(cuota.monto || 0), 0);
  const falta = Math.max(total - pagado, 0);

  return { total, pagado, falta };
}

const emptyCuota = {
  fecha: todayDateString(),
  monto: '',
  descripcion: '',
};

export default function PagoCuotasModal({ show, pago = null, onClose, onUpdated }) {
  const { data, setData, post, processing, errors, reset, clearErrors } = useForm(emptyCuota);
  const resumen = useMemo(() => calcResumen(pago), [pago]);
  const cuotas = pago?.cuotas ?? [];
  const canRegister = resumen.falta > 0;

  useEffect(() => {
    reset(emptyCuota);
    clearErrors();
  }, [pago, show]);

  const closeModal = () => {
    reset(emptyCuota);
    clearErrors();
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!pago || !canRegister) {
      return;
    }

    post(route('pagos.cuotas.store', pago.id), {
      preserveScroll: true,
      onSuccess: () => {
        showSuccess('Cuota registrada', 'El abono fue registrado exitosamente.');
        reset({ ...emptyCuota, fecha: todayDateString() });
        clearErrors();
        onUpdated?.();
      },
      onError: () => showError('Datos inválidos', 'Revisa los campos del formulario.'),
    });
  };

  const confirmDeleteCuota = async (cuota) => {
    const result = await showDelete(
      '¿Eliminar esta cuota?',
      `Se eliminará el abono de ${formatCurrency(cuota.monto, pago.moneda)}.`
    );

    if (!result.isConfirmed) {
      return;
    }

    router.delete(route('pagos.cuotas.destroy', [pago.id, cuota.id]), {
      preserveScroll: true,
      onSuccess: () => {
        showSuccess('Cuota eliminada', 'El abono fue eliminado exitosamente.');
        onUpdated?.();
      },
      onError: () => showError('Error', 'No se pudo eliminar la cuota.'),
    });
  };

  if (!pago) {
    return null;
  }

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <div className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">Cuotas del pago</h2>
          <p className="mt-1 text-sm text-gray-600">
            {pago.proveedor?.nombre || 'Sin proveedor'} · {pago.grupo?.nombre || 'Sin grupo'}
          </p>
        </div>

        <div className="space-y-6 px-6 py-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Total</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatCurrency(resumen.total, pago.moneda)}
              </p>
            </div>
            <div className="rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-green-700">Pagado</p>
              <p className="mt-1 text-lg font-semibold text-green-800">
                {formatCurrency(resumen.pagado, pago.moneda)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-amber-700">Falta</p>
              <p className="mt-1 text-lg font-semibold text-amber-800">
                {formatCurrency(resumen.falta, pago.moneda)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-xl border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-900">Registrar cuota</h3>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <InputLabel htmlFor="cuota-fecha" value="Fecha" />
                <TextInput
                  id="cuota-fecha"
                  type="date"
                  value={data.fecha}
                  onChange={(e) => setData('fecha', e.target.value)}
                  className="mt-1 block w-full"
                  required
                  disabled={!canRegister}
                />
                <InputError message={errors.fecha} className="mt-2" />
              </div>

              <div>
                <InputLabel htmlFor="cuota-monto" value="Monto" />
                <TextInput
                  id="cuota-monto"
                  type="number"
                  min="0.01"
                  max={canRegister ? resumen.falta : undefined}
                  step="0.01"
                  value={data.monto}
                  onChange={(e) => setData('monto', e.target.value)}
                  className="mt-1 block w-full"
                  required
                  disabled={!canRegister}
                />
                {canRegister && (
                  <p className="mt-1 text-xs text-gray-500">
                    Máximo: {formatCurrency(resumen.falta, pago.moneda)}
                  </p>
                )}
                <InputError message={errors.monto} className="mt-2" />
              </div>

              <div className="md:col-span-2">
                <InputLabel htmlFor="cuota-descripcion" value="Descripción" />
                <TextareaInput
                  id="cuota-descripcion"
                  value={data.descripcion}
                  onChange={(e) => setData('descripcion', e.target.value)}
                  className="mt-1 block w-full"
                  rows={3}
                  disabled={!canRegister}
                />
                <InputError message={errors.descripcion} className="mt-2" />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <PrimaryButton type="submit" disabled={processing || !canRegister}>
                {processing ? 'Guardando...' : 'Registrar cuota'}
              </PrimaryButton>
            </div>

            {!canRegister && (
              <p className="mt-3 text-sm text-green-700">
                El pago ya está cubierto por las cuotas registradas.
              </p>
            )}
          </form>

          <div>
            <h3 className="text-sm font-semibold text-gray-900">Cuotas registradas</h3>

            {cuotas.length > 0 ? (
              <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Fecha
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Monto
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Descripción
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {cuotas.map((cuota) => (
                      <tr key={cuota.id} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900">
                          {formatDate(cuota.fecha)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">
                          {formatCurrency(cuota.monto, pago.moneda)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {cuota.descripcion || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => confirmDeleteCuota(cuota)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                            title="Eliminar cuota"
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500">
                No hay cuotas registradas.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-6 py-4">
          <SecondaryButton type="button" onClick={closeModal}>
            Cerrar
          </SecondaryButton>
        </div>
      </div>
    </Modal>
  );
}
