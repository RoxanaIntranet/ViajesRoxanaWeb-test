import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Clock3, Power, Radio, ScanLine, Send, Users } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { showToast } from '@/utils/swal';

const VISIBILIDAD = [
  ['child', 'Recorrido del hijo'],
  ['luggage', 'Maleta'],
  ['internal', 'Solo interno'],
];

const ESTADO_ESCANEO = {
  queued: 'En cola',
  recorded: 'Registrado',
  skipped: 'Sin teléfono',
  failed: 'Falló',
  duplicate: 'Ya enviado',
  skipped_activity: 'No participa',
  absent_trip: 'Ausente del viaje',
};

function horaLocal(valor) {
  if (!valor) return '';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? ''
    : fecha.toLocaleString('es-PE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' });
}

function TarjetaMensaje({ item, subgrupos, alumnos, grupoId, avance }) {
  const activos = subgrupos.filter((subgrupo) => subgrupo.aviso?.itinerario_id === item.id);
  const [marcados, setMarcados] = useState(activos.map((subgrupo) => subgrupo.id));
  const [visibility, setVisibility] = useState(item.visibility || 'child');
  const [busqueda, setBusqueda] = useState('');
  const [hijoId, setHijoId] = useState('');
  const [reenviar, setReenviar] = useState(false);
  const [alcance, setAlcance] = useState('subgrupo');
  const [enviando, setEnviando] = useState(false);
  const vivo = activos.length > 0;

  const coincidencias = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (texto.length < 2) return [];
    return alumnos.filter((alumno) => alumno.nombre.toLowerCase().includes(texto)).slice(0, 6);
  }, [alumnos, busqueda]);

  const alternar = (id) => {
    setMarcados((actual) => (actual.includes(id) ? actual.filter((itemId) => itemId !== id) : [...actual, id]));
  };

  const postear = (nombreRuta, payload = {}) => {
    setEnviando(true);
    router.post(route(nombreRuta, grupoId), {
      grupo_itinerario_id: item.id,
      visibility,
      subgrupo_ids: marcados,
      force_resend: reenviar,
      ...payload,
    }, {
      preserveScroll: true,
      onFinish: () => setEnviando(false),
    });
  };

  return (
    <article className={`flex flex-col rounded-2xl border p-4 shadow-sm ${vivo ? 'border-emerald-200 bg-gradient-to-br from-white via-emerald-50/70 to-white' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#b9272d]">{item.hora}</p>
          <h3 className="mt-1 text-lg font-bold text-slate-950">{item.titulo || 'Sin título'}</h3>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${vivo ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
          {vivo ? 'ACTIVO' : 'DESACTIVADO'}
        </span>
      </div>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{item.mensaje}</p>
      {vivo && (
        <p className="mt-2 text-xs font-semibold text-emerald-800">
          Activo en {activos.map((subgrupo) => subgrupo.nombre).join(', ')}
          {avance ? ` · ${avance.escaneados} / ${avance.total} escaneados hoy` : ''}
        </p>
      )}
      {vivo && avance?.faltantes?.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">
          Faltan: {avance.faltantes.join(', ')}
          {avance.faltantes_restantes > 0 ? ` y ${avance.faltantes_restantes} más` : ''}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {VISIBILIDAD.map(([valor, etiqueta]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setVisibility(valor)}
            className={`min-h-10 rounded-full px-3 text-xs font-semibold ${visibility === valor ? 'bg-[#b9272d] text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">Subgrupos</p>
        <button type="button" onClick={() => setMarcados(subgrupos.map((subgrupo) => subgrupo.id))} className="text-sm font-semibold text-[#b9272d]">
          Marcar todos
        </button>
      </div>
      <ul className="mt-2 space-y-1">
        {subgrupos.map((subgrupo) => {
          const este = subgrupo.aviso?.itinerario_id === item.id;
          const otro = subgrupo.aviso && !este;
          return (
            <li key={subgrupo.id}>
              <label className="flex min-h-11 items-start gap-3 rounded-xl px-1 py-1">
                <input
                  type="checkbox"
                  checked={marcados.includes(subgrupo.id)}
                  onChange={() => alternar(subgrupo.id)}
                  className="mt-1 rounded border-slate-300 text-[#b9272d] focus:ring-[#b9272d]"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{subgrupo.nombre}</span>
                  {este && <span className="block text-xs text-emerald-700">Este mensaje está activo aquí</span>}
                  {otro && <span className="block text-xs text-amber-700">Ahora activo: {subgrupo.aviso.etiqueta}</span>}
                  {!subgrupo.aviso && <span className="block text-xs text-slate-400">Desactivado</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <label className="mt-2 flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={reenviar} onChange={(event) => setReenviar(event.target.checked)} className="mt-1 rounded border-slate-300 text-[#b9272d] focus:ring-[#b9272d]" />
        Volver a enviar a quien ya lo recibió hoy
      </label>

      <fieldset className="mt-3">
        <legend className="text-sm font-semibold text-slate-800">Enviar ahora a</legend>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {[
            ['subgrupo', 'Todos los marcados'],
            ['asistieron', 'Solo quienes asistieron'],
          ].map(([valor, etiqueta]) => (
            <label key={valor} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold ${alcance === valor ? 'bg-[#b9272d] text-white' : 'bg-slate-100 text-slate-700'}`}>
              <input
                type="radio"
                name={`alcance-${item.id}`}
                value={valor}
                checked={alcance === valor}
                onChange={() => setAlcance(valor)}
                className="text-[#b9272d] focus:ring-[#b9272d]"
              />
              {etiqueta}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {alcance === 'asistieron'
            ? 'Solo alumnos con Asistió hoy en Monitoreo, dentro de los subgrupos marcados.'
            : 'Todos los alumnos vinculados de los subgrupos marcados.'}
        </p>
      </fieldset>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" disabled={enviando || marcados.length === 0} onClick={() => postear('nfc-modes.activar')} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#b9272d] px-4 text-sm font-semibold text-white disabled:opacity-50">
          <Power className="h-4 w-4" /> Activar
        </button>
        <button type="button" disabled={enviando || marcados.length === 0 || !vivo} onClick={() => postear('nfc-modes.desactivar')} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 disabled:opacity-50">
          <Power className="h-4 w-4" /> Desactivar
        </button>
        <button type="button" disabled={enviando || marcados.length === 0} onClick={() => postear('nfc-modes.enviar', { alcance })} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#b9272d] ring-1 ring-red-200 disabled:opacity-50 sm:col-span-2">
          <Users className="h-4 w-4" /> {alcance === 'asistieron' ? 'Enviar ahora a quienes asistieron' : 'Enviar ahora a los marcados'}
        </button>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <p className="text-sm font-semibold text-slate-800">Un alumno</p>
        <input
          type="search"
          value={busqueda}
          onChange={(event) => { setBusqueda(event.target.value); setHijoId(''); }}
          placeholder="Buscar por nombre"
          className="mt-2 min-h-11 w-full rounded-xl border-slate-200 text-sm focus:border-[#b9272d] focus:ring-[#b9272d]"
        />
        {coincidencias.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-xl ring-1 ring-slate-200">
            {coincidencias.map((alumno) => (
              <li key={alumno.id}>
                <button
                  type="button"
                  onClick={() => { setHijoId(alumno.id); setBusqueda(alumno.nombre); }}
                  className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm hover:bg-rose-50"
                >
                  <span className="font-semibold text-slate-900">{alumno.nombre}</span>
                  <span className="text-slate-500">{alumno.subgrupo || 'Sin subgrupo'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          disabled={enviando || !hijoId}
          onClick={() => postear('nfc-modes.enviar', { hijo_id: hijoId, subgrupo_ids: [] })}
          className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Enviar a este alumno
        </button>
        <p className="mt-1 text-xs text-slate-500">Este envío no enciende ni apaga el modo del bus.</p>
      </div>
    </article>
  );
}

export default function Show({ grupo, fecha, dias = [], subgrupos = [], alumnos = [], avance = {}, escaneos = [] }) {
  const { flash } = usePage().props;
  const dia = dias.find((item) => item.fecha === fecha) || dias[0];
  const vivos = subgrupos.filter((subgrupo) => subgrupo.aviso);

  useEffect(() => {
    if (flash?.success) showToast(flash.success, 'success', 'top-end');
    if (flash?.error) showToast(flash.error, 'error', 'top-end');
  }, [flash?.success, flash?.error]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      router.reload({ only: ['subgrupos', 'avance', 'escaneos'], preserveScroll: true, preserveState: true });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <AuthenticatedLayout header="Modos NFC">
      <Head title={`Modos NFC · ${grupo.nombre}`} />
      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-rose-50 via-orange-50/70 to-amber-50 py-6 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-5 px-3 sm:px-6">
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8f252a] via-[#b9272d] to-[#d52e27] px-5 py-6 text-white shadow-xl shadow-red-900/15 sm:px-7">
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Link href={route('nfc-modes.index')} className="text-sm font-medium text-red-100 hover:text-white">Grupos</Link>
                <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-semibold">
                  <Radio className="h-4 w-4" /> Operación en tiempo real
                </div>
                <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{grupo.nombre}</h1>
                <p className="mt-1 max-w-xl text-sm text-red-50/90">{grupo.destino || 'Sin destino'}. Varios TC pueden escanear a la vez: cada alumno recibe el aviso una sola vez hoy.</p>
              </div>
              <Link href={grupo.itinerario} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-4 text-sm font-bold text-[#9f252b]">
                Editar itinerario
              </Link>
            </div>
          </section>

          <section className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${vivos.length ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-start gap-3">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${vivos.length ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {vivos.length ? <ScanLine className="h-6 w-6" /> : <Power className="h-6 w-6" />}
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-950">{vivos.length ? 'Modo NFC activo' : 'Modo NFC desactivado'}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {vivos.length
                    ? vivos.map((subgrupo) => `${subgrupo.nombre}: ${subgrupo.aviso.etiqueta}`).join(' · ')
                    : 'Los escaneos abren la ficha y no envían WhatsApp. Activa un mensaje en los subgrupos que correspondan.'}
                </p>
              </div>
            </div>
          </section>

          {dias.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto">
              {dias.map((item) => (
                <button
                  key={item.fecha}
                  type="button"
                  onClick={() => router.get(route('nfc-modes.grupo', grupo.id), { fecha: item.fecha }, { preserveScroll: true })}
                  className={`min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold ${item.fecha === fecha ? 'bg-[#b9272d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                >
                  {item.etiqueta}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="grid gap-4 md:grid-cols-2">
              {(dia?.items || []).length === 0 ? (
                <p className="rounded-2xl bg-white px-4 py-5 text-sm text-slate-600 ring-1 ring-slate-200 md:col-span-2">
                  Este día no tiene mensajes. Agrégalos en el itinerario del grupo, con un título para el padre.
                </p>
              ) : dia.items.map((item) => (
                <TarjetaMensaje
                  key={item.id}
                  item={item}
                  subgrupos={subgrupos}
                  alumnos={alumnos}
                  grupoId={grupo.id}
                  avance={avance[item.id] || avance[String(item.id)]}
                />
              ))}
            </div>

            <aside className="self-start overflow-hidden rounded-2xl border border-orange-200 bg-white shadow-sm">
              <div className="flex items-center gap-3 bg-gradient-to-r from-red-50 to-orange-50 p-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#b9272d] text-white"><Clock3 className="h-5 w-5" /></span>
                <div>
                  <h2 className="font-bold text-slate-950">Actividad reciente</h2>
                  <p className="text-xs text-slate-500">Se actualiza sola mientras escanean</p>
                </div>
              </div>
              <div className="space-y-1 px-4 py-3">
                {escaneos.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Los escaneos de los TC aparecerán aquí.</p>}
                {escaneos.map((escaneo) => (
                  <div key={escaneo.id} className="border-b border-slate-100 py-3 last:border-0">
                    <p className="truncate text-sm font-semibold text-slate-950">{escaneo.alumno}</p>
                    <p className="text-xs text-slate-500">{escaneo.titulo} · {escaneo.scanner}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{ESTADO_ESCANEO[escaneo.status] || escaneo.status}{escaneo.created_at ? ` · ${horaLocal(escaneo.created_at)}` : ''}</p>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
