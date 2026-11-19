import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import PulseraTypeahead, { pulseraDisplayLabel } from '@/Components/PulseraTypeahead';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showError, showSuccess } from '@/utils/swal';
import { etiquetaTipoMaleta } from '@/utils/tipoMaleta';

// TextInput trae py-3 px-4; el ! fuerza el tamaño compacto de esta pantalla.
const compactInputClass = 'mt-1 block w-full !rounded-lg !px-3 !py-2 text-sm';
const compactSelectClass =
  'mt-1 block w-full rounded-lg border-gray-300 py-2 text-sm shadow-sm focus:border-red-500 focus:ring-red-500';

function etiquetaEquipaje(equipaje) {
  const detalle = [equipaje.num_etiqueta, equipaje.color].filter(Boolean).join(', ');

  const tipo = etiquetaTipoMaleta(equipaje.tip_maleta, equipaje.peso_kg);

  return detalle ? `${tipo} (${detalle})` : tipo;
}

function PulseraChip({ pulsera }) {
  const ficha = pulsera.equipaje ? etiquetaEquipaje(pulsera.equipaje) : null;
  const sinFicha = !ficha;

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-md border px-2 py-0.5 text-xs ${
        sinFicha
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-green-200 bg-green-50 text-green-800'
      }`}
      title={pulsera.token}
    >
      <span className="truncate">
        {pulseraDisplayLabel(pulsera)}
        {sinFicha ? ' · Sin ficha' : ` · ${ficha}`}
      </span>
    </span>
  );
}

export function CheckInRow({ participante, subgrupos, pulserasDisponibles, pulserasMaletaDisponibles }) {
  const estaVinculado = participante.estado === 'vinculado';
  const subgrupoActual = participante.subgrupo_operativo;
  const pulseraActual = estaVinculado
    ? participante.hijo?.pulsera_nfc
    : participante.pulsera_nfc;
  const pulserasMaletaActuales = estaVinculado
    ? participante.hijo?.pulseras_maleta ?? []
    : participante.pulseras_maleta ?? [];

  const opcionesSubgrupo = subgrupos.filter(
    (subgrupo) => Number(subgrupo.grupo_id) === Number(participante.grupo_id)
  );

  const maletasRegistradas = estaVinculado ? participante.hijo?.equipajes ?? [] : [];
  const maletasSinFicha = maletasRegistradas.filter((equipaje) => !equipaje.pulsera_nfc);

  const [menusAbiertos, setMenusAbiertos] = useState({ alumno: false, maleta: false });
  const menuAbierto = menusAbiertos.alumno || menusAbiertos.maleta;

  const marcarMenu = (campo) => (abierto) => {
    setMenusAbiertos((prev) => (prev[campo] === abierto ? prev : { ...prev, [campo]: abierto }));
  };

  const { data, setData, patch, processing, errors } = useForm({
    subgrupo_id: subgrupoActual?.id ? String(subgrupoActual.id) : '',
    pulsera_id: pulseraActual?.id ? String(pulseraActual.id) : '',
    pulsera_maleta_id: '',
    equipaje_id: '',
  });

  const pulserasAlumnoOpciones = pulseraActual
    ? [
        pulseraActual,
        ...pulserasDisponibles.filter((pulsera) => String(pulsera.id) !== String(pulseraActual.id)),
      ]
    : pulserasDisponibles;

  const maletasOpciones = pulserasMaletaDisponibles.filter(
    (pulsera) => String(pulsera.id) !== String(data.pulsera_id)
  );

  const submit = (event) => {
    event.preventDefault();
    patch(route('check-in.update', participante.id), {
      preserveScroll: true,
      onSuccess: () => showSuccess('Asignación guardada', 'El subgrupo y las pulseras NFC quedaron registrados.'),
      onError: (validationErrors) => {
        showError(
          'No se pudo completar',
          validationErrors.subgrupo_id
            || validationErrors.pulsera_id
            || validationErrors.pulsera_maleta_id
            || validationErrors.equipaje_id
            || 'Revisa los datos.'
        );
      },
    });
  };

  return (
    // z-30 solo mientras el menú está abierto: la tarjeta de abajo lo tapaba.
    <Card padding="none" className={menuAbierto ? 'relative z-30' : undefined}>
      <form onSubmit={submit} className="space-y-2.5 p-3 sm:px-4 sm:py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-gray-900">{participante.nombres}</h3>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                estaVinculado
                  ? 'bg-green-100 text-green-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {estaVinculado ? 'Vinculado' : 'Pendiente'}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            {participante.doc_tipo} {participante.doc_numero} · {participante.grupo?.nombre}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={`subgrupo-${participante.id}`} className="text-xs font-medium text-gray-500">
              Subgrupo
            </label>
            <select
              id={`subgrupo-${participante.id}`}
              value={data.subgrupo_id}
              onChange={(event) => setData('subgrupo_id', event.target.value)}
              className={compactSelectClass}
              required
            >
              <option value="">Seleccionar</option>
              {opcionesSubgrupo.map((subgrupo) => (
                <option key={subgrupo.id} value={subgrupo.id}>
                  {subgrupo.nombre} · cap. {subgrupo.capacidad_maxima}
                </option>
              ))}
            </select>
            <InputError message={errors.subgrupo_id} className="mt-1" />
          </div>

          <div>
            <label htmlFor={`pulsera-${participante.id}`} className="text-xs font-medium text-gray-500">
              Pulsera alumno
            </label>
            <PulseraTypeahead
              id={`pulsera-${participante.id}`}
              pulseras={pulserasAlumnoOpciones}
              value={data.pulsera_id}
              onChange={(pulsera) => setData((current) => ({
                ...current,
                pulsera_id: pulsera ? String(pulsera.id) : '',
              }))}
              error={errors.pulsera_id}
              inputClassName={compactInputClass}
              allowEmpty={!pulseraActual}
              onOpenChange={marcarMenu('alumno')}
            />
          </div>
        </div>

        <div>
          <label htmlFor={`pulsera-maleta-${participante.id}`} className="text-xs font-medium text-gray-500">
            Maletas
          </label>
          {pulserasMaletaActuales.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {pulserasMaletaActuales.map((pulsera) => (
                <PulseraChip key={pulsera.id} pulsera={pulsera} />
              ))}
            </div>
          )}
          {maletasSinFicha.length > 0 && (
            <p className="mt-1 text-xs text-amber-800">
              Sin etiqueta: {maletasSinFicha.map(etiquetaEquipaje).join(' · ')}
            </p>
          )}
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <PulseraTypeahead
                id={`pulsera-maleta-${participante.id}`}
                pulseras={maletasOpciones}
                value={data.pulsera_maleta_id}
                onChange={(pulsera) => setData((current) => ({
                  ...current,
                  pulsera_maleta_id: pulsera ? String(pulsera.id) : '',
                  equipaje_id: pulsera ? current.equipaje_id : '',
                }))}
                error={errors.pulsera_maleta_id}
                placeholder="Agregar etiqueta..."
                inputClassName="block w-full !rounded-lg !px-3 !py-2 text-sm"
                onOpenChange={marcarMenu('maleta')}
              />
            </div>
            <PrimaryButton
              type="submit"
              size="sm"
              disabled={processing || !data.subgrupo_id}
              className="w-full justify-center sm:mt-0 sm:w-auto"
            >
              {processing ? 'Guardando...' : 'Guardar'}
            </PrimaryButton>
          </div>
          {estaVinculado && data.pulsera_maleta_id && maletasSinFicha.length > 0 && (
            <div className="mt-1.5">
              <label htmlFor={`equipaje-${participante.id}`} className="text-xs font-medium text-gray-500">
                Esta etiqueta corresponde a
              </label>
              <select
                id={`equipaje-${participante.id}`}
                value={data.equipaje_id}
                onChange={(event) => setData('equipaje_id', event.target.value)}
                className={compactSelectClass}
              >
                <option value="">Aún no registrada</option>
                {maletasSinFicha.map((equipaje) => (
                  <option key={equipaje.id} value={equipaje.id}>
                    {etiquetaEquipaje(equipaje)}
                  </option>
                ))}
              </select>
              <InputError message={errors.equipaje_id} className="mt-1" />
              {!data.equipaje_id && (
                <p className="mt-1 text-xs text-amber-800">
                  Si no eliges una maleta, el escaneo seguirá pendiente aunque el padre ya las haya registrado.
                </p>
              )}
            </div>
          )}
          {estaVinculado && data.pulsera_maleta_id && maletasRegistradas.length > 0 && maletasSinFicha.length === 0 && (
            <p className="mt-1 text-xs text-amber-800">
              Este alumno ya tiene ficha en todas las maletas registradas. Si agregas otra etiqueta, el escaneo dirá pendiente hasta que exista otra maleta.
            </p>
          )}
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
  pulserasMaletaDisponibles = [],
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
    <AuthenticatedLayout>
      <Head title="Asignar alumnos" />

      <div className="px-3 py-5 sm:px-5 sm:py-6">
        <div className="mx-auto w-full max-w-4xl space-y-2.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-xl font-bold text-red-600 sm:text-2xl">Asignar alumnos a subgrupos y pulseras NFC</h1>
            <Link href={route('Fichas-nfc.index')} className="w-full sm:w-auto">
              <SecondaryButton
                type="button"
                className="w-full justify-center normal-case tracking-normal text-sm sm:w-auto"
              >
                Pulseras NFC
              </SecondaryButton>
            </Link>
          </div>

          <Card padding="none">
            <form onSubmit={submitSearch} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:px-4">
              <TextInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="DNI o nombre"
                className="w-full !rounded-lg !px-3 !py-2 text-sm"
                autoFocus
              />
              <PrimaryButton type="submit" size="sm" className="w-full justify-center sm:w-auto">
                Buscar
              </PrimaryButton>
            </form>
          </Card>

          {filters.search && participantes.length === 0 && (
            <Card>
              <p className="p-6 text-center text-sm text-gray-500 sm:p-8">
                No hay coincidencias en el padrón.
              </p>
            </Card>
          )}

          {participantes.map((participante) => (
            <CheckInRow
              key={participante.id}
              participante={participante}
              subgrupos={subgrupos}
              pulserasDisponibles={pulserasDisponibles}
              pulserasMaletaDisponibles={pulserasMaletaDisponibles}
            />
          ))}
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
