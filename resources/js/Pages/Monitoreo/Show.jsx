import { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { showConfirm, showToast } from '@/utils/swal';

const PRESENCIA = {
  sin_confirmar: 'Sin confirmar',
  asistio: 'Asistió',
  no_asistio: 'No asistió',
  falto: 'Faltó',
};

const AVISO = {
  enviado: 'Enviado',
  fallo: 'Falló',
  encolado: 'En cola',
  sin_enviar: 'Sin enviar',
  sin_numero: 'Sin número',
  mismo_numero: 'Mismo número',
  no_recibe: 'No recibe',
  parcial: 'Incompleto',
  sin_vincular: 'Sin padre',
};

const FILTROS = [
  ['todos', 'Todos'],
  ['sin_confirmar', 'Sin confirmar'],
  ['faltan', 'Faltan aviso'],
  ['salud', 'Salud'],
];

function claseAviso(estado) {
  if (estado === 'enviado') return 'text-green-700';
  if (estado === 'fallo') return 'text-red-700';
  if (estado === 'encolado' || estado === 'parcial') return 'text-amber-700';
  return 'text-slate-500';
}

function clasePresencia(estado, activo) {
  const base = 'min-h-11 rounded-xl px-2 text-xs font-semibold sm:text-sm';
  if (!activo) return `${base} bg-slate-50 text-slate-600 ring-1 ring-slate-200`;
  if (estado === 'asistio') return `${base} bg-green-600 text-white`;
  if (estado === 'no_asistio') return `${base} bg-slate-700 text-white`;
  if (estado === 'falto') return `${base} bg-red-600 text-white`;
  return base;
}

function faltaAviso(alumno) {
  if (!alumno.vinculado || alumno.presencia === 'no_asistio' || alumno.presencia === 'falto') return false;

  return ['sin_enviar', 'fallo', 'encolado', 'sin_numero'].includes(alumno.padre.estado);
}

function textoEmergencia(fila) {
  if (fila.estado === 'mismo_numero') {
    return `Mismo número · ${AVISO[fila.estado_padre] || 'Sin enviar'}`;
  }

  return AVISO[fila.estado] || 'Sin enviar';
}

function lineasSaludExtra(alumno) {
  const etiquetas = alumno.salud.etiquetas.map((etiqueta) => etiqueta.toLowerCase());

  return alumno.salud.detalle.filter((linea) => {
    const texto = linea.texto.toLowerCase();

    return !etiquetas.includes(texto);
  });
}

export default function Show({ subgrupo, enCurso = false, alumnos = [] }) {
  const { errors: erroresPagina = {}, flash } = usePage().props;
  const errores = erroresPagina ?? {};
  useEffect(() => {
    if (flash?.success) showToast(flash.success, 'success', 'top-end');
    if (flash?.error) showToast(flash.error, 'error', 'top-end');
  }, [flash?.success, flash?.error]);

  const [filtro, setFiltro] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [guardando, setGuardando] = useState(null);
  const [limpiando, setLimpiando] = useState(false);
  const hayMarcas = alumnos.some((alumno) => alumno.presencia_guardada);

  const asistieron = alumnos.filter((alumno) => alumno.presencia === 'asistio').length;
  const sinConfirmar = alumnos.filter((alumno) => alumno.presencia === 'sin_confirmar').length;
  const faltan = alumnos.filter(faltaAviso).length;
  const conSalud = alumnos.filter((alumno) => alumno.salud.alerta || alumno.salud.ficha_vacia).length;

  const visibles = alumnos.filter((alumno) => {
    const nombre = alumno.nombre.toLowerCase();
    if (busqueda.trim() && !nombre.includes(busqueda.trim().toLowerCase())) return false;
    if (filtro === 'faltan') return faltaAviso(alumno);
    if (filtro === 'salud') return alumno.salud.alerta || alumno.salud.ficha_vacia;
    if (filtro === 'sin_confirmar') return alumno.presencia === 'sin_confirmar';
    return true;
  });

  const limpiar = async () => {
    const confirmacion = await showConfirm(
      'Limpiar asistencia de hoy',
      'Asistió, No asistió y Faltó vuelven a Sin confirmar en este bus. Sirve para la siguiente actividad. Quien está ausente de todo el viaje no cambia.',
      'Sí, limpiar',
    );
    if (!confirmacion.isConfirmed) return;

    setLimpiando(true);
    router.delete(route('monitoreo.presencia.limpiar', subgrupo.id), {
      preserveScroll: true,
      onFinish: () => setLimpiando(false),
    });
  };

  const marcar = (alumno, estado) => {
    const yaGuardado = alumno.presencia === estado && alumno.presencia_guardada;
    setGuardando(alumno.clave);
    router.patch(route('monitoreo.presencia', subgrupo.id), {
      tipo: alumno.tipo,
      id: alumno.id,
      estado: yaGuardado ? 'sin_confirmar' : estado,
    }, {
      preserveScroll: true,
      onFinish: () => setGuardando(null),
    });
  };

  const conteoFiltro = {
    sin_confirmar: sinConfirmar,
    faltan,
    salud: conSalud,
  };

  return (
    <AuthenticatedLayout header="Monitoreo">
      <Head title={`Monitoreo · ${subgrupo.nombre}`} />

      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={route('monitoreo.index')} className="text-sm font-medium text-slate-500 hover:text-[#b9272d]">
              Buses
            </Link>
            <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">{subgrupo.nombre}</h1>
            <p className="truncate text-sm text-slate-500">
              {[subgrupo.grupo, subgrupo.tc ? `TC ${subgrupo.tc}` : null].filter(Boolean).join(' · ') || 'Sin grupo'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.reload({ preserveScroll: true })}
            className="min-h-11 shrink-0 rounded-xl bg-white px-3 text-sm font-semibold text-[#b9272d] ring-1 ring-red-200"
          >
            Actualizar
          </button>
        </div>

        {!enCurso ? (
          <p className="mt-4 rounded-2xl bg-white px-4 py-5 text-sm text-slate-600 ring-1 ring-slate-200">
            Este subgrupo no tiene viaje en curso hoy.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{asistieron}</span> asistieron de {alumnos.length}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Escanear la pulsera del alumno lo marca como Asistió. No asistió: avisaron que no viene. Faltó: no apareció.
            </p>
            <button
              type="button"
              onClick={limpiar}
              disabled={limpiando || !hayMarcas}
              className="mt-2 min-h-11 rounded-xl bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 disabled:opacity-50"
            >
              {limpiando ? 'Limpiando...' : 'Limpiar asistencia'}
            </button>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="search"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar alumno"
                className="min-h-11 w-full rounded-xl border-slate-200 text-base shadow-sm focus:border-[#b9272d] focus:ring-[#b9272d] sm:max-w-xs sm:text-sm"
              />
              <div className="flex gap-1.5 overflow-x-auto">
                {FILTROS.map(([id, label]) => {
                  const cantidad = conteoFiltro[id];
                  const texto = cantidad > 0 ? `${label} ${cantidad}` : label;

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFiltro(id)}
                      className={`min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold ${
                        filtro === id ? 'bg-[#b9272d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'
                      }`}
                    >
                      {texto}
                    </button>
                  );
                })}
              </div>
            </div>

            {errores.presencia && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errores.presencia}</p>
            )}

            {alumnos.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-white px-4 py-5 text-sm text-slate-600 ring-1 ring-slate-200">
                Este subgrupo no tiene alumnos asignados.
              </p>
            ) : visibles.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-white px-4 py-5 text-sm text-slate-600 ring-1 ring-slate-200">
                Ningún alumno coincide con la búsqueda.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                {visibles.map((alumno) => {
                  const abiertoEste = abierto === alumno.clave;
                  const extraSalud = lineasSaludExtra(alumno);

                  return (
                    <article key={alumno.clave} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-bold leading-snug text-slate-900">{alumno.nombre}</h2>
                        {alumno.presencia === 'sin_confirmar' ? (
                          <span className="shrink-0 text-xs font-medium text-slate-400">Sin confirmar</span>
                        ) : alumno.presencia_hora ? (
                          <span className="shrink-0 text-xs text-slate-400">{alumno.presencia_hora}</span>
                        ) : null}
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-1.5">
                        {['asistio', 'no_asistio', 'falto'].map((estado) => (
                          <button
                            key={estado}
                            type="button"
                            disabled={guardando === alumno.clave}
                            onClick={() => marcar(alumno, estado)}
                            className={clasePresencia(estado, alumno.presencia === estado)}
                          >
                            {PRESENCIA[estado]}
                          </button>
                        ))}
                      </div>

                      <p className="mt-2 text-sm leading-5 text-slate-700">
                        <span className={claseAviso(alumno.padre.estado)}>
                          Padre {AVISO[alumno.padre.estado] || 'Sin enviar'}
                        </span>
                        <span className="text-slate-300"> · </span>
                        <span className={claseAviso(alumno.emergencia_resumen)}>
                          Emergencia {AVISO[alumno.emergencia_resumen] || 'Sin enviar'}
                        </span>
                        {!alumno.tiene_pulsera && <span className="text-slate-500"> · Sin pulsera</span>}
                        {!alumno.vinculado && <span className="text-amber-700"> · Sin padre</span>}
                      </p>

                      {alumno.ausente_viaje && (
                        <p className="mt-1 text-sm font-medium text-slate-600">Ausente de todo el viaje</p>
                      )}

                      {(alumno.salud.alerta || alumno.salud.ficha_vacia) && (
                        <p className="mt-1 text-sm font-medium leading-5 text-red-800">
                          {alumno.salud.ficha_vacia && !alumno.salud.alerta
                            ? 'Ficha de salud vacía'
                            : alumno.salud.etiquetas.join(' · ')}
                        </p>
                      )}

                      {!abiertoEste && alumno.ultimo_padre && (
                        <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-600">
                          {alumno.ultimo_padre.mensaje}
                          <span className="text-slate-400"> · {alumno.ultimo_padre.hora}</span>
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => setAbierto(abiertoEste ? null : alumno.clave)}
                        className="mt-2 min-h-9 text-sm font-semibold text-[#b9272d]"
                      >
                        {abiertoEste ? 'Ocultar' : 'Más'}
                      </button>

                      {abiertoEste && (
                        <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 text-sm leading-5 text-slate-700">
                          {alumno.ultimo_padre && (
                            <p>
                              <span className="font-semibold text-slate-900">
                                {alumno.ultimo_padre.origen} · {alumno.ultimo_padre.hora}
                              </span>
                              <span className="block text-slate-600">{alumno.ultimo_padre.mensaje}</span>
                            </p>
                          )}
                          {alumno.vinculado && (
                            <p>
                              {alumno.padre.nombre || 'Padre'}
                              {alumno.padre.telefono ? ` · ${alumno.padre.telefono}` : ' · sin teléfono'}
                            </p>
                          )}
                          {alumno.emergencias.map((fila) => (
                            <p key={`${fila.telefono}-${fila.nombre}`}>
                              {fila.nombre} · {fila.telefono} · {textoEmergencia(fila)}
                            </p>
                          ))}
                          {alumno.salud.sangre && <p>Sangre {alumno.salud.sangre}</p>}
                          {extraSalud.map((linea) => (
                            <p key={`${linea.tipo}-${linea.texto}`}>{linea.tipo}: {linea.texto}</p>
                          ))}
                          {(alumno.maletas > 0 || alumno.etiquetas_maleta > 0) && (
                            <p>{alumno.maletas} maletas · {alumno.etiquetas_maleta} etiquetas</p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AuthenticatedLayout>
  );
}
