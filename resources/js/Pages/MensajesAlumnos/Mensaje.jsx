import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { Select } from '@/Components/ui';
import {
  AyudaHuecosMensaje,
  BotonesHuecosMensaje,
  LIMITE_MENSAJE_SEGUIMIENTO,
  useInsercionHueco,
} from '@/Components/HuecosMensaje';
import Swal from 'sweetalert2';

/** Texto corto en el <option>; el textarea recibe el aviso completo. */
function etiquetaOpcionCronograma(item) {
  const texto = String(item.mensaje || '').replace(/\s+/g, ' ').trim();
  const corto = texto.length > 80 ? `${texto.slice(0, 80)}…` : texto;

  return `${item.hora} — ${corto || 'Sin texto'}`;
}

export default function Mensaje({
  subgrupo,
  alumnos = [],
  diasCronograma = [],
  fechaHoy = '',
  esUnSoloDia = true,
}) {
  const { data, setData, post, processing, errors } = useForm({
    mensaje: '',
    url_mapa: subgrupo?.url_mapa || '',
  });
  const { ref: mensajeRef, insertar } = useInsercionHueco(
    data.mensaje,
    (texto) => setData('mensaje', texto),
  );
  const usaMapa = data.mensaje.includes('{mapa}');
  const alumnosConCelular = alumnos.filter((alumno) => alumno.celular);
  const [fechaCronograma, setFechaCronograma] = useState(() => {
    if (diasCronograma.some((dia) => dia.fecha === fechaHoy)) {
      return fechaHoy;
    }

    return diasCronograma[0]?.fecha || '';
  });
  const [cronogramaId, setCronogramaId] = useState('');
  const diaSeleccionado = useMemo(
    () => diasCronograma.find((dia) => dia.fecha === fechaCronograma) || null,
    [diasCronograma, fechaCronograma],
  );
  const avisosDelDia = diaSeleccionado?.items ?? [];
  const hayCronogramaEnElGrupo = diasCronograma.some((dia) => dia.items?.length > 0);

  const cambiarFechaCronograma = (fecha) => {
    setFechaCronograma(fecha);
    setCronogramaId('');
  };

  const aplicarAviso = (id) => {
    setCronogramaId(id);
    if (!id) return;

    const item = avisosDelDia.find((aviso) => String(aviso.id) === String(id));
    if (!item) return;

    setData('mensaje', item.mensaje);
  };

  const enviar = (event) => {
    event.preventDefault();

    if (!data.mensaje.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Campo requerido',
        text: 'Escribe el mensaje para los alumnos.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    if (alumnosConCelular.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Sin destinatarios',
        text: 'Ningún alumno del subgrupo tiene celular registrado.',
        confirmButtonColor: '#059669',
      });
      return;
    }

    Swal.fire({
      icon: 'question',
      title: '¿Enviar mensaje?',
      text: `WhatsApp se enviará a los celulares registrados de ${alumnosConCelular.length} alumno(s).`,
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#059669',
    }).then((result) => {
      if (!result.isConfirmed) return;
      post(route('mensajes-alumnos.enviar', subgrupo.id));
    });
  };

  return (
    <AuthenticatedLayout header="Mensajes a alumnos">
      <Head title="Enviar WhatsApp a alumnos" />

      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        <div className="border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
            <button
              type="button"
              onClick={() => router.visit(route('mensajes-alumnos.index'))}
              className="text-sm font-medium text-gray-600 transition-colors hover:text-gray-900"
            >
              ← Volver
            </button>
            <div className="text-right">
              <h1 className="text-xl font-bold text-gray-900 lg:text-2xl">Mensaje a alumnos</h1>
              <p className="text-sm text-gray-500">{subgrupo?.nombre}</p>
            </div>
          </div>
        </div>

        <form onSubmit={enviar} className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 rounded-xl border border-gray-100 bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-gray-900">{subgrupo?.grupo?.nombre}</h2>
            <p className="mt-1 text-sm text-gray-600">
              {subgrupo?.grupo?.paquete?.nombre} · TC: {subgrupo?.tc?.name || 'Sin asignar'}
            </p>
          </div>

          <div className="mb-6 rounded-xl border border-gray-100 bg-white p-6 shadow-lg">
            <InputLabel
              htmlFor={esUnSoloDia ? 'cronograma_id' : 'fecha_cronograma'}
              value="Aviso del cronograma"
              className="mb-3 text-lg font-semibold"
            />
            <div className={`mb-4 grid grid-cols-1 gap-3 ${esUnSoloDia ? '' : 'sm:grid-cols-2'}`}>
              {!esUnSoloDia && (
                <div>
                  <InputLabel htmlFor="fecha_cronograma" value="Día del viaje" className="mb-2 text-sm font-semibold" />
                  <Select
                    id="fecha_cronograma"
                    value={fechaCronograma}
                    onChange={(event) => cambiarFechaCronograma(event.target.value)}
                    disabled={diasCronograma.length === 0}
                  >
                    {diasCronograma.length === 0 ? (
                      <option value="">Sin fechas de viaje</option>
                    ) : (
                      diasCronograma.map((dia) => (
                        <option key={dia.fecha} value={dia.fecha}>
                          Día {dia.numero} — {dia.etiqueta}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              )}
              <div>
                {!esUnSoloDia && (
                  <InputLabel htmlFor="cronograma_id" value="Aviso" className="mb-2 text-sm font-semibold" />
                )}
                <Select
                  id="cronograma_id"
                  value={cronogramaId}
                  onChange={(event) => aplicarAviso(event.target.value)}
                  disabled={avisosDelDia.length === 0}
                >
                  <option value="">
                    {avisosDelDia.length === 0
                      ? 'No hay avisos en este día'
                      : 'Elegir un aviso del cronograma'}
                  </option>
                  {avisosDelDia.map((item) => (
                    <option key={item.id} value={item.id}>
                      {etiquetaOpcionCronograma(item)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {!hayCronogramaEnElGrupo && subgrupo?.grupo?.id ? (
              <p className="mb-4 text-sm text-gray-500">
                Este grupo aún no tiene cronograma.{' '}
                <Link
                  href={route('grupos.cronograma.index', subgrupo.grupo.id)}
                  className="font-medium text-emerald-700 hover:underline"
                >
                  Agregar avisos
                </Link>
                {' '}o escribe el mensaje a mano.
              </p>
            ) : avisosDelDia.length === 0 ? (
              <p className="mb-4 text-sm text-gray-500">
                No hay avisos en esta fecha. Elige otro día o escribe el mensaje a mano.
              </p>
            ) : (
              <p className="mb-4 text-sm text-gray-500">
                Al elegir un aviso se copia al recuadro; puedes editarlo antes de enviar.
              </p>
            )}
            <InputLabel htmlFor="mensaje" value="Mensaje para los alumnos" className="mb-3 text-lg font-semibold" />
            <BotonesHuecosMensaje onInsert={insertar} disabled={processing} />
            <AyudaHuecosMensaje className="mb-3 mt-2">
              Cada alumno recibe sus propios datos. Si no usas botones, el texto se envía exactamente como lo escribiste.
            </AyudaHuecosMensaje>
            <textarea
              ref={mensajeRef}
              id="mensaje"
              value={data.mensaje}
              onChange={(event) => setData('mensaje', event.target.value)}
              maxLength={LIMITE_MENSAJE_SEGUIMIENTO}
              rows={7}
              placeholder="Hola {hijo}, nos encontramos en el punto de reunión del {subgrupo}."
              className="w-full resize-y rounded-lg border border-gray-300 px-4 py-4 text-base focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
            />
            <InputError message={errors.mensaje} className="mt-2" />
            <div className="mt-3 text-right text-sm text-gray-500">
              {data.mensaje.length}/{LIMITE_MENSAJE_SEGUIMIENTO}
            </div>

            {usaMapa && (
              <div className="mt-5 border-t border-gray-100 pt-5">
                <InputLabel htmlFor="url_mapa" value="Enlace del mapa" className="mb-2 font-semibold" />
                <TextInput
                  id="url_mapa"
                  type="url"
                  value={data.url_mapa}
                  onChange={(event) => setData('url_mapa', event.target.value)}
                  placeholder="https://..."
                  className="w-full"
                />
                <InputError message={errors.url_mapa} className="mt-2" />
              </div>
            )}
          </div>

          <div className="mb-6 rounded-xl border border-gray-100 bg-white p-6 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-900">
              Alumnos del subgrupo ({alumnosConCelular.length} con celular)
            </h3>
            <ul className="mt-4 divide-y divide-gray-100">
              {alumnos.map((alumno) => (
                <li key={alumno.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="font-medium text-gray-900">{alumno.nombre}</span>
                  <span className={alumno.celular ? 'text-sm text-gray-600' : 'text-sm font-medium text-red-500'}>
                    {alumno.celular || 'Sin celular'}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end gap-3">
            <SecondaryButton type="button" onClick={() => router.visit(route('mensajes-alumnos.index'))}>
              Cancelar
            </SecondaryButton>
            <PrimaryButton
              type="submit"
              disabled={processing || !data.mensaje.trim() || alumnosConCelular.length === 0}
            >
              {processing ? 'Enviando...' : 'Enviar WhatsApp a alumnos'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </AuthenticatedLayout>
  );
}
