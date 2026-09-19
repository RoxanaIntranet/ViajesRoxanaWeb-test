import React, { useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import HijoTypeahead from '@/Components/HijoTypeahead';
import EquipajeTypeahead from '@/Components/EquipajeTypeahead';
import { showError, showSuccess } from '../../utils/swal';

export const tipoOptions = ['Correa', 'Sin correa', 'Con hueco', 'Tarjeta'];
export const destinoLabels = {
  1: 'Alumno',
  2: 'Maleta',
};

export const estadoLabels = {
  1: 'Disponible',
  2: 'Asignada',
  3: 'Perdida',
  4: 'Bloqueada',
  5: 'Dañada',
};

function createFormData() {
  return {
    nombre: 'Correa',
    cantidad: '1',
  };
}

function editFormData(pulsera) {
  return {
    nombre: pulsera.nombre || 'Correa',
    estado: String(pulsera.estado || 1),
    tipo: String(pulsera.tipo || 1),
    hijo_id: pulsera.hijo_id ? String(pulsera.hijo_id) : '',
    participante_id: pulsera.participante_id ? String(pulsera.participante_id) : '',
    asignacion_alumno: pulsera.participante_id ? 'participante' : 'hijo',
    equipaje_id: pulsera.equipaje_id ? String(pulsera.equipaje_id) : '',
  };
}

export default function PulseraFormModal({
  show,
  pulsera = null,
  hijos = [],
  participantes = [],
  equipajes = [],
  onClose,
}) {
  const isEditing = Boolean(pulsera);
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm(
    isEditing ? editFormData(pulsera) : createFormData()
  );

  const nombreOptions = useMemo(() => {
    if (data.nombre && !tipoOptions.includes(data.nombre)) {
      return [data.nombre, ...tipoOptions];
    }
    return tipoOptions;
  }, [data.nombre]);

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
      put(route('Fichas-nfc.update', pulsera.id), options);
      return;
    }

    post(route('Fichas-nfc.store'), options);
  };

  const handleHijoChange = (hijo) => {
    setData('hijo_id', hijo ? hijo.id : '');
  };

  const handleParticipanteChange = (participante) => {
    setData('participante_id', participante ? participante.id : '');
  };

  const handleEquipajeChange = (equipaje) => {
    setData('equipaje_id', equipaje ? equipaje.id : '');
  };

  const handleDestinoChange = (tipo) => {
    setData((currentData) => ({
      ...currentData,
      tipo,
      equipaje_id: tipo === '2' ? currentData.equipaje_id : '',
    }));
  };

  const handleAsignacionAlumnoChange = (asignacionAlumno) => {
    setData((currentData) => ({
      ...currentData,
      asignacion_alumno: asignacionAlumno,
      hijo_id: asignacionAlumno === 'hijo' ? currentData.hijo_id : '',
      participante_id: asignacionAlumno === 'participante' ? currentData.participante_id : '',
    }));
  };

  return (
    <Modal show={show} onClose={closeModal} maxWidth="2xl">
      <form onSubmit={handleSubmit} className="max-h-[85vh] overflow-y-auto">
        <div className="border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {isEditing ? 'Editar Fichas NFC' : 'Registrar Pulseras NFC'}
          </h2>
          
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {isEditing ? (
              <>
                <div>
                  <InputLabel htmlFor="pulsera-nombre" value="Tipo físico" />
                  <select
                    id="pulsera-nombre"
                    value={data.nombre}
                    onChange={(e) => setData('nombre', e.target.value)}
                    className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                    required
                  >
                    {nombreOptions.map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {tipo}
                      </option>
                    ))}
                  </select>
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
                  <InputLabel value="Destino de la ficha NFC" />
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {Object.entries(destinoLabels).map(([value, label]) => (
                      <label
                        key={value}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                          data.tipo === value
                            ? 'border-red-500 bg-red-50'
                            : 'border-gray-200 bg-white hover:border-red-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="tipo"
                          value={value}
                          checked={data.tipo === value}
                          onChange={(e) => handleDestinoChange(e.target.value)}
                          className="mt-1 text-red-600 focus:ring-red-500"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{label}</p>
                          <p className="text-xs text-gray-500">
                            {value === '1'
                              ? 'La ficha publica mostrara los datos del participante.'
                              : 'La ficha publica mostrara la maleta y al alumno dueño, aunque aún no haya fotos.'}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                  <InputError message={errors.tipo} className="mt-2" />
                </div>

                <div className="md:col-span-2">
                  <InputLabel htmlFor="pulsera-hijo" value="Alumno asignado" />
                  <div>
                    <div className="mb-2 flex flex-wrap gap-4 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="asignacion_alumno"
                          value="hijo"
                          checked={data.asignacion_alumno === 'hijo'}
                          onChange={() => handleAsignacionAlumnoChange('hijo')}
                          className="text-red-600 focus:ring-red-500"
                        />
                        Alumno vinculado
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="asignacion_alumno"
                          value="participante"
                          checked={data.asignacion_alumno === 'participante'}
                          onChange={() => handleAsignacionAlumnoChange('participante')}
                          className="text-red-600 focus:ring-red-500"
                        />
                        Preinscrito pendiente
                      </label>
                    </div>

                    {data.asignacion_alumno === 'participante' ? (
                      <HijoTypeahead
                        hijos={participantes}
                        value={data.participante_id}
                        onChange={handleParticipanteChange}
                        error={errors.participante_id}
                        showInscripcionEstado={false}
                        placeholder="Buscar preinscrito por nombre o documento..."
                      />
                    ) : (
                      <HijoTypeahead
                        hijos={hijos}
                        value={data.hijo_id}
                        onChange={handleHijoChange}
                        error={errors.hijo_id}
                        showInscripcionEstado={false}
                        placeholder="Buscar hijo por nombre o documento..."
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {data.tipo === '2'
                      ? 'La etiqueta queda del alumno aunque todavía no haya registrado el equipaje.'
                      : 'La asignación pendiente se transferirá automáticamente cuando el padre vincule al estudiante.'}
                  </p>
                </div>

                {data.tipo === '2' && (
                  <div className="md:col-span-2">
                    <InputLabel htmlFor="pulsera-equipaje" value="Ficha de maleta (opcional)" />
                    <EquipajeTypeahead
                      equipajes={equipajes}
                      value={data.equipaje_id}
                      onChange={handleEquipajeChange}
                      error={errors.equipaje_id}
                      placeholder="Buscar maleta por etiqueta, tipo o participante..."
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Si el padre ya registró la maleta, vincúlala aquí. Si no, déjalo vacío.
                    </p>
                  </div>
                )}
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
