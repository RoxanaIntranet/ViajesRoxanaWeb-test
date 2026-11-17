import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import { AyudaHuecosMensaje, BotonesHuecosMensaje, LIMITE_MENSAJE_SEGUIMIENTO, OpcionSinPlantilla, useInsercionHueco } from '@/Components/HuecosMensaje';
import { Button, FormError } from '@/Components/ui';
import { formatDateRange, formatDateSafe } from '@/utils/dateUtils';
import { showDelete, showError, showSuccess } from '@/utils/swal';

const textareaClass =
    'w-full min-h-[5.5rem] px-3 py-2 bg-surface-input border border-transparent rounded-input focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-sm text-gray-900 placeholder-gray-500 resize-y';

const timeInputClass =
  'w-full px-3 py-2 text-sm bg-surface-input border border-transparent rounded-input focus:ring-2 focus:ring-red-500 focus:border-red-500 text-gray-900';

function horaAMinutos(hora) {
  if (!hora) return null;
  const [h, m] = hora.split(':').map((parte) => Number.parseInt(parte, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function minutosAHora(total) {
  if (total == null || total < 0 || total >= 24 * 60) return null;
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/** min/max inclusivos del input time, un minuto dentro del vecino. */
/** La hora del viaje es la de Lima, igual que el hueco {hora} del WhatsApp. */
function horaActualLima() {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  let hora = partes.find((parte) => parte.type === 'hour')?.value ?? '00';
  const minuto = partes.find((parte) => parte.type === 'minute')?.value ?? '00';
  if (hora === '24') hora = '00';

  return `${hora.padStart(2, '0')}:${minuto.padStart(2, '0')}`;
}

function horaDentroDelRango(hora, min, max) {
  let elegida = hora;
  if (min && elegida < min) elegida = min;
  if (max && elegida > max) elegida = max;

  return elegida;
}

function rangoHoraDelFormulario(items, item) {
  if (item) {
    const index = items.findIndex((i) => i.id === item.id);
    const anterior = index > 0 ? items[index - 1] : null;
    const siguiente = index >= 0 && index < items.length - 1 ? items[index + 1] : null;
    const min = anterior ? minutosAHora(horaAMinutos(anterior.hora) + 1) : undefined;
    const max = siguiente ? minutosAHora(horaAMinutos(siguiente.hora) - 1) : undefined;
    let ayuda = null;
    if (anterior && siguiente) ayuda = `Entre ${anterior.hora} y ${siguiente.hora}`;
    else if (anterior) ayuda = `Después de ${anterior.hora}`;
    else if (siguiente) ayuda = `Antes de ${siguiente.hora}`;

    return { min, max, ayuda };
  }

  const ultimo = items.at(-1);
  if (!ultimo) {
    return { min: undefined, max: undefined, ayuda: null };
  }

  return {
    min: minutosAHora(horaAMinutos(ultimo.hora) + 1),
    max: undefined,
    ayuda: `Después de ${ultimo.hora}`,
  };
}

function IconClock({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function etiquetaConteo(cantidad, programa) {
  return `${cantidad} ${cantidad === 1 ? programa.singular : programa.plural}`;
}

function FormularioMensaje({ grupoId, fecha, items = [], submitLabel = 'Agregar', item = null, onCancel = null, programa }) {
  const editing = Boolean(item);
  const { min, max, ayuda } = rangoHoraDelFormulario(items, item);
  const formId = item?.id ?? fecha ?? 'nuevo';
  const horaInicial = item?.hora || (programa.conTitulo ? horaDentroDelRango(horaActualLima(), min, max) : '');
  const { data, setData, post, put, processing, errors, reset } = useForm({
    fecha: fecha || item?.fecha || '',
    hora: horaInicial,
    mensaje: item?.mensaje || '',
    ...(programa.conTitulo ? {
      titulo: item?.titulo || '',
      // Interno no quita la plantilla: solo oculta el punto en el recorrido del padre.
      visibility: item?.visibility || 'internal',
      usar_plantilla: item ? item.usar_plantilla !== false : true,
    } : {}),
  });
  const { ref: mensajeRef, insertar } = useInsercionHueco(data.mensaje, (texto) => setData('mensaje', texto));

  const handleSubmit = (e) => {
    e.preventDefault();

    const options = {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => {
        showSuccess(
          editing ? 'Actualizado' : 'Agregado',
          editing ? programa.actualizado : programa.agregado,
        );
        if (editing) {
          onCancel?.();
          return;
        }
        if (programa.conTitulo) {
          const minimo = minutosAHora((horaAMinutos(data.hora) ?? -1) + 1);
          setData({
            fecha: fecha || '',
            hora: horaDentroDelRango(horaActualLima(), minimo, undefined),
            mensaje: '',
            titulo: '',
            visibility: 'internal',
            usar_plantilla: true,
          });
          return;
        }
        reset('hora', 'mensaje');
      },
    };

    if (editing) {
      put(route(programa.routeUpdate, [grupoId, item.id]), options);
      return;
    }

    post(route(programa.routeStore, grupoId), options);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
      {programa.conTitulo && (
        <label htmlFor={`titulo-${formId}`} className="mb-2 block">
          <span className="mb-1 block text-xs font-semibold text-gray-600">Título para el padre</span>
          <input
            id={`titulo-${formId}`}
            value={data.titulo}
            onChange={(e) => setData('titulo', e.target.value)}
            maxLength={80}
            required
            placeholder="Ej. Llegada al hotel"
            className="w-full rounded-input border border-transparent bg-surface-input px-3 py-2 text-sm text-gray-900 focus:border-red-500 focus:ring-2 focus:ring-red-500"
          />
          <FormError message={errors.titulo} className="text-xs" />
        </label>
      )}
      <div className="flex flex-col sm:flex-row sm:items-start gap-2">
        <div className="sm:w-[7.5rem] shrink-0">
          <label htmlFor={`hora-${formId}`} className="block mb-1 text-xs font-semibold text-gray-600">
            Hora
          </label>
          <input
            id={`hora-${formId}`}
            type="time"
            value={data.hora}
            min={min || undefined}
            max={max || undefined}
            onChange={(e) => setData('hora', e.target.value)}
            required
            className={timeInputClass}
          />
          {ayuda && !errors.hora && (
            <p className="mt-1 text-[11px] leading-tight text-gray-500">{ayuda}</p>
          )}
          <FormError message={errors.hora} className="text-xs" />
        </div>

        <div className="flex-1 min-w-0">
          <label htmlFor={`mensaje-${formId}`} className="block mb-1 text-xs font-semibold text-gray-600">
            Mensaje
          </label>
          <BotonesHuecosMensaje onInsert={insertar} disabled={processing} />
          <AyudaHuecosMensaje className="mt-1 mb-1.5">
            {programa.conTitulo
              ? (data.usar_plantilla
                ? 'Sin botones, este aviso se envuelve en el saludo, el hijo y el mapa.'
                : 'Cada familia recibe su dato si usas un botón. Este aviso no lleva la plantilla.')
              : programa.ayuda}
          </AyudaHuecosMensaje>
          <textarea
            ref={mensajeRef}
            id={`mensaje-${formId}`}
            value={data.mensaje}
            onChange={(e) => setData('mensaje', e.target.value)}
            maxLength={LIMITE_MENSAJE_SEGUIMIENTO}
            required
            rows={4}
            placeholder={programa.placeholder}
            className={textareaClass}
          />
          <div className="mt-0.5 flex items-start justify-between gap-2">
            <FormError message={errors.mensaje} className="text-xs" />
            <span className="ml-auto text-[11px] text-gray-400 tabular-nums">{data.mensaje.length}/{LIMITE_MENSAJE_SEGUIMIENTO}</span>
          </div>
          {programa.conTitulo && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[['child', 'Recorrido del alumno'], ['luggage', 'Maleta'], ['internal', 'Interno']].map(([valor, etiqueta]) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setData('visibility', valor)}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold ${data.visibility === valor ? 'bg-red-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'}`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          )}
          {programa.conTitulo && (
            <OpcionSinPlantilla
              id={`sin-plantilla-${formId}`}
              checked={!data.usar_plantilla}
              disabled={processing}
              onChange={(sinPlantilla) => setData('usar_plantilla', !sinPlantilla)}
            />
          )}
        </div>

        <div className="flex gap-2 sm:pt-[22px] shrink-0">
          {editing && (
            <Button type="button" variant="outline" size="sm" onClick={onCancel} className="flex-1 sm:flex-none py-2">
              Cancelar
            </Button>
          )}
          <Button type="submit" size="sm" loading={processing} className="flex-1 sm:flex-none py-2 px-4">
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

function ListaMensajes({ grupoId, items, editingId, onEdit, onCancelEdit, programa }) {
  const confirmDelete = async (item) => {
    const result = await showDelete(programa.eliminarTitulo, programa.eliminarTexto);

    if (!result.isConfirmed) return;

    router.delete(route(programa.routeDestroy, [grupoId, item.id]), {
      preserveScroll: true,
      preserveState: true,
      onSuccess: () => showSuccess('Eliminado', programa.eliminado),
      onError: () => showError('Error', programa.eliminarError),
    });
  };

  if (!items.length) {
    return (
      <p className="text-sm text-gray-500 py-3">
        {programa.vacio}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {items.map((item) => (
        <li key={item.id} className="py-2 first:pt-0">
          {editingId === item.id ? (
            <FormularioMensaje
              grupoId={grupoId}
              fecha={item.fecha}
              items={items}
              item={item}
              submitLabel="Guardar"
              onCancel={onCancelEdit}
              programa={programa}
            />
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="inline-flex items-center shrink-0 rounded-md bg-red-50 px-2 py-0.5 font-mono text-sm font-semibold text-brand-dark tabular-nums">
                  {item.hora}
                </span>
                <div className="min-w-0">
                  {programa.conTitulo && item.titulo && (
                    <p className="text-sm font-semibold text-gray-950">
                      {item.titulo}
                      <span className={`ml-2 inline-flex rounded-full px-2 py-0.5 align-middle text-[11px] font-semibold ${
                        item.visibility === 'luggage'
                          ? 'bg-amber-100 text-amber-800'
                          : item.visibility === 'internal'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                      >
                        {item.visibility === 'luggage' ? 'Maleta' : item.visibility === 'internal' ? 'Interno' : 'Recorrido del alumno'}
                      </span>
                      {item.usar_plantilla === false && (
                        <span className="ml-1 inline-flex rounded-full bg-orange-100 px-2 py-0.5 align-middle text-[11px] font-semibold text-orange-800">
                          Sin plantilla
                        </span>
                      )}
                    </p>
                  )}
                  <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{item.mensaje}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 sm:pl-2">
                <button
                  type="button"
                  onClick={() => onEdit(item.id)}
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg text-sm font-medium text-blue-700 hover:bg-blue-50"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => confirmDelete(item)}
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  Eliminar
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function BloqueDia({ grupoId, dia, defaultOpen, mostrarEncabezado, programa }) {
  const [abierto, setAbierto] = useState(defaultOpen);
  const [editingId, setEditingId] = useState(null);

  const cuerpo = (
    <>
      <ListaMensajes
        grupoId={grupoId}
        items={dia.items}
        editingId={editingId}
        onEdit={setEditingId}
        onCancelEdit={() => setEditingId(null)}
        programa={programa}
      />
      <FormularioMensaje grupoId={grupoId} fecha={dia.fecha} items={dia.items} programa={programa} />
    </>
  );

  if (!mostrarEncabezado) {
    return <div>{cuerpo}</div>;
  }

  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 sm:px-5 text-left bg-white hover:bg-gray-50"
        aria-expanded={abierto}
      >
        <span className="font-semibold text-gray-900 text-sm sm:text-base">
          Día {dia.numero} — {dia.etiqueta}
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-gray-500">{etiquetaConteo(dia.items.length, programa)}</span>
          <svg
            className={`w-5 h-5 text-gray-500 transition-transform ${abierto ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      {abierto && <div className="border-t border-gray-100 px-4 py-4 sm:px-5 bg-white">{cuerpo}</div>}
    </div>
  );
}

/**
 * Pantalla compartida por Itinerario (padres) y Cronograma (alumnos).
 * `programa` cambia textos y rutas; el orden por hora es el mismo.
 */
export default function ProgramaMensajes({ grupo, esUnSoloDia, dias = [], programa }) {
  const totalMensajes = useMemo(
    () => dias.reduce((suma, dia) => suma + dia.items.length, 0),
    [dias]
  );

  return (
    <AuthenticatedLayout>
      <Head title={`${programa.titulo} — ${grupo.nombre}`} />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-3xl mx-auto space-y-5">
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
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">{programa.titulo}</h2>
            {programa.bajada && (
              <p className="mt-1 text-sm text-gray-600">{programa.bajada}</p>
            )}
          </div>

          <Card>
            <div className="flex items-start gap-3">
              <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-brand-dark shrink-0">
                <IconClock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-semibold text-gray-900 truncate">{grupo.nombre}</p>
                <p className="text-sm text-gray-500">
                  {grupo.paquete?.nombre || 'Sin paquete'}
                  {grupo.paquete?.destino ? ` · ${grupo.paquete.destino}` : ''}
                </p>
                <p className="text-sm font-medium text-gray-800 mt-1">
                  {esUnSoloDia
                    ? formatDateSafe(grupo.fecha_inicio)
                    : formatDateRange(grupo.fecha_inicio, grupo.fecha_fin)}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {etiquetaConteo(totalMensajes, programa)}
                  {!esUnSoloDia ? ` · ${dias.length} días` : ''}
                </p>
              </div>
            </div>
          </Card>

          <Card>
            {esUnSoloDia ? (
              <BloqueDia
                grupoId={grupo.id}
                dia={dias[0] || { fecha: grupo.fecha_inicio, items: [] }}
                defaultOpen
                mostrarEncabezado={false}
                programa={programa}
              />
            ) : (
              <div className="space-y-3">
                {dias.map((dia, index) => (
                  <BloqueDia
                    key={dia.fecha}
                    grupoId={grupo.id}
                    dia={dia}
                    defaultOpen={index === 0}
                    mostrarEncabezado
                    programa={programa}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
