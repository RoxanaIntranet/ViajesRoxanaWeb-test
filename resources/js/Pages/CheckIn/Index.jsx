import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showError, showSuccess } from '@/utils/swal';

function CheckInRow({ participante, subgrupos, pulserasDisponibles }) {
  const estaVinculado = participante.estado === 'vinculado';
  const subgrupoActual = participante.subgrupo_operativo;
  const pulseraActual = estaVinculado
    ? participante.hijo?.pulsera_nfc
    : participante.pulsera_nfc;

  const opcionesSubgrupo = subgrupos.filter(
    (subgrupo) => Number(subgrupo.grupo_id) === Number(participante.grupo_id)
  );

  const { data, setData, patch, processing, errors } = useForm({
    subgrupo_id: subgrupoActual?.id ? String(subgrupoActual.id) : '',
    pulsera_id: '',
  });

  const submit = (event) => {
    event.preventDefault();
    patch(route('check-in.update', participante.id), {
      preserveScroll: true,
      onSuccess: () => showSuccess('Check-in actualizado', 'La asignación operativa quedó lista.'),
      onError: (validationErrors) => {
        showError(
          'No se pudo completar',
          validationErrors.subgrupo_id || validationErrors.pulsera_id || 'Revisa los datos.'
        );
      },
    });
  };

  return (
    <Card>
      <form onSubmit={submit} className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">{participante.nombres}</h3>
            <p className="text-sm text-gray-600">
              {participante.doc_tipo} {participante.doc_numero} · {participante.grupo?.nombre}
            </p>
          </div>
          <span
            className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${
              estaVinculado
                ? 'bg-green-100 text-green-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {estaVinculado ? 'Vinculado' : 'Pendiente de vinculación'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor={`subgrupo-${participante.id}`} className="text-sm font-medium text-gray-700">
              Subgrupo
            </label>
            <select
              id={`subgrupo-${participante.id}`}
              value={data.subgrupo_id}
              onChange={(event) => setData('subgrupo_id', event.target.value)}
              className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
              required
            >
              <option value="">Seleccionar subgrupo</option>
              {opcionesSubgrupo.map((subgrupo) => (
                <option key={subgrupo.id} value={subgrupo.id}>
                  {subgrupo.nombre} · capacidad {subgrupo.capacidad_maxima}
                </option>
              ))}
            </select>
            <InputError message={errors.subgrupo_id} className="mt-1" />
          </div>

          <div>
            <label htmlFor={`pulsera-${participante.id}`} className="text-sm font-medium text-gray-700">
              Pulsera NFC
            </label>
            {pulseraActual ? (
              <div className="mt-1 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm">
                <p className="font-medium text-green-900">{pulseraActual.nombre}</p>
                <p className="font-mono text-xs text-green-700">{pulseraActual.token}</p>
              </div>
            ) : (
              <>
                <select
                  id={`pulsera-${participante.id}`}
                  value={data.pulsera_id}
                  onChange={(event) => setData('pulsera_id', event.target.value)}
                  className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                >
                  <option value="">Asignar después</option>
                  {pulserasDisponibles.map((pulsera) => (
                    <option key={pulsera.id} value={pulsera.id}>
                      {pulsera.nombre} · {pulsera.token.slice(-8)}
                    </option>
                  ))}
                </select>
                <InputError message={errors.pulsera_id} className="mt-1" />
              </>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <PrimaryButton type="submit" disabled={processing || !data.subgrupo_id}>
            {processing ? 'Guardando...' : 'Confirmar check-in'}
          </PrimaryButton>
        </div>
      </form>
    </Card>
  );
}

export default function Index({
  filters = {},
  participantes = [],
  subgrupos = [],
  pulserasDisponibles = [],
}) {
  const [search, setSearch] = useState(filters.search || '');

  const submitSearch = (event) => {
    event.preventDefault();
    router.get(route('check-in.index'), search.trim() ? { search: search.trim() } : {}, {
      preserveState: true,
      replace: true,
    });
  };

  return (
    <AuthenticatedLayout
      header={<h2 className="text-lg font-semibold text-gray-800">Check-in operativo</h2>}
    >
      <Head title="Check-in operativo" />

      <div className="px-3 py-5 sm:px-5">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-red-600">Check-in rápido</h1>
              <p className="mt-1 text-sm text-gray-600">
                Busca en el padrón de preinscritos por DNI o nombre y confirma subgrupo y pulsera.
              </p>
            </div>
            <Link href={route('Fichas-nfc.index')}>
              <SecondaryButton type="button">Pulseras NFC</SecondaryButton>
            </Link>
          </div>

          <Card>
            <form onSubmit={submitSearch} className="flex flex-col gap-3 p-4 sm:flex-row">
              <TextInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="DNI o nombre del estudiante"
                className="w-full"
                autoFocus
              />
              <PrimaryButton type="submit" className="justify-center sm:w-auto">
                Buscar
              </PrimaryButton>
            </form>
          </Card>

          {filters.search && participantes.length === 0 && (
            <Card>
              <p className="p-8 text-center text-sm text-gray-500">
                No se encontraron plazas activas en el padrón de preinscritos con ese dato.
              </p>
            </Card>
          )}

          {participantes.map((participante) => (
            <CheckInRow
              key={participante.id}
              participante={participante}
              subgrupos={subgrupos}
              pulserasDisponibles={pulserasDisponibles}
            />
          ))}
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
