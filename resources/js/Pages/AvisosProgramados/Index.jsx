import React, { useMemo } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Clock3, Send, Users, XCircle } from 'lucide-react';
import { AyudaHuecosMensaje, BotonesHuecosMensaje, useInsercionHueco } from '@/Components/HuecosMensaje';

const ESTADOS = {
  programado: 'Programado',
  procesando: 'Enviando',
  enviado: 'Enviado',
  cancelado: 'Cancelado',
  fallo: 'Con error',
};

const estadoClass = (estado) => ({
  programado: 'bg-amber-100 text-amber-800', procesando: 'bg-blue-100 text-blue-800',
  enviado: 'bg-emerald-100 text-emerald-800', cancelado: 'bg-slate-100 text-slate-600',
  fallo: 'bg-red-100 text-red-700',
}[estado] || 'bg-slate-100 text-slate-600');

function formatoFecha(fecha) {
  // Los avisos se calculan en el servidor en hora Perú. Fijar la zona evita
  // que otro celular los vea desplazados por su propia configuración horaria.
  return fecha ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(fecha)) : '—';
}

export default function Index({ grupos = [], avisos = [], soloSubgrupo = false }) {
  const { flash } = usePage().props;
  const form = useForm({ grupo_id: '', subgrupo_id: '', mensaje: '', url_mapa: '', minutos: 2 });
  const grupo = useMemo(() => grupos.find((item) => String(item.id) === String(form.data.grupo_id)), [grupos, form.data.grupo_id]);
  const subgrupos = grupo?.subgrupos || [];
  const mensajeInput = useInsercionHueco(form.data.mensaje, (mensaje) => form.setData('mensaje', mensaje));

  const submit = (event) => {
    event.preventDefault();
    form.post(route('avisos-programados.store'), {
      preserveScroll: true,
      onSuccess: () => form.reset('subgrupo_id', 'mensaje', 'url_mapa', 'minutos'),
    });
  };

  const cancelar = (aviso) => {
    if (!window.confirm('¿Cancelar este aviso antes de que sea enviado?')) return;
    router.patch(route('avisos-programados.cancel', aviso.id), {}, { preserveScroll: true });
  };

  return <AuthenticatedLayout header="Avisos programados">
    <Head title="Avisos programados" />
    <main className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/40 to-amber-50/70 py-7">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        <section className="rounded-3xl bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] p-6 text-white shadow-xl sm:p-8">
          <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Clock3 /></span><div><h1 className="text-2xl font-bold sm:text-3xl">Avisos programados</h1><p className="mt-2 max-w-2xl text-sm text-red-50 sm:text-base">Programa un WhatsApp para un grupo o subgrupo. Se enviará al padre/titular y a un solo contacto adicional principal por familia.</p></div></div>
        </section>

        {flash?.success && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-medium text-emerald-800">{flash.success}</div>}

        <section className="rounded-3xl border border-white bg-white/90 p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-[#b9272d]"><Send className="h-5 w-5" /></span><div><h2 className="text-xl font-bold text-slate-900">Nuevo aviso</h2><p className="text-sm text-slate-500">El tiempo mínimo es 1 minuto. Máximo: 30 días.</p></div></div>
          <form onSubmit={submit} className="grid gap-5 lg:grid-cols-2">
            <label className="block"><span className="text-sm font-semibold text-slate-800">Grupo</span><select required value={form.data.grupo_id} onChange={(e) => { form.setData('grupo_id', e.target.value); form.setData('subgrupo_id', ''); }} className="mt-1.5 w-full rounded-xl border-slate-300"><option value="">Selecciona un grupo</option>{grupos.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select>{form.errors.grupo_id && <p className="mt-1 text-xs text-red-600">{form.errors.grupo_id}</p>}</label>
            <label className="block"><span className="text-sm font-semibold text-slate-800">Subgrupo {!soloSubgrupo && <span className="font-normal text-slate-500">(opcional)</span>}</span><select required={soloSubgrupo} value={form.data.subgrupo_id} disabled={!grupo} onChange={(e) => form.setData('subgrupo_id', e.target.value)} className="mt-1.5 w-full rounded-xl border-slate-300 disabled:bg-slate-100">{!soloSubgrupo && <option value="">Todo el grupo</option>}{soloSubgrupo && <option value="">Selecciona tu subgrupo</option>}{subgrupos.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select>{form.errors.subgrupo_id && <p className="mt-1 text-xs text-red-600">{form.errors.subgrupo_id}</p>}</label>
            <label className="block"><span className="text-sm font-semibold text-slate-800">Enviar en cuántos minutos</span><input required type="number" min="1" max="43200" value={form.data.minutos} onChange={(e) => form.setData('minutos', e.target.value)} className="mt-1.5 w-full rounded-xl border-slate-300" />{form.errors.minutos && <p className="mt-1 text-xs text-red-600">{form.errors.minutos}</p>}</label>
            <label className="block"><span className="text-sm font-semibold text-slate-800">Enlace GPS <span className="font-normal text-slate-500">(opcional)</span></span><input type="url" value={form.data.url_mapa} onChange={(e) => form.setData('url_mapa', e.target.value)} placeholder="https://…" className="mt-1.5 w-full rounded-xl border-slate-300" />{form.errors.url_mapa && <p className="mt-1 text-xs text-red-600">{form.errors.url_mapa}</p>}</label>
            <label className="block lg:col-span-2"><span className="text-sm font-semibold text-slate-800">Mensaje</span><div className="mt-2"><BotonesHuecosMensaje onInsert={mensajeInput.insertar} disabled={form.processing} /></div><AyudaHuecosMensaje className="mt-2">Toca un botón para escribir la llave en el mensaje: por ejemplo, <strong>{'{padre}'}</strong> o <strong>{'{mapa}'}</strong>. Al enviarlo, cada familia recibe su dato.</AyudaHuecosMensaje><textarea ref={mensajeInput.ref} required rows="5" maxLength="1500" value={form.data.mensaje} onChange={(e) => form.setData('mensaje', e.target.value)} placeholder="Ej.: Ya estamos saliendo hacia {grupo}." className="mt-2 w-full rounded-xl border-slate-300" /> <span className="mt-1 block text-right text-xs text-slate-400">{form.data.mensaje.length}/1500</span>{form.errors.mensaje && <p className="text-xs text-red-600">{form.errors.mensaje}</p>}</label>
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 lg:col-span-2"><p className="flex gap-2 text-sm text-slate-600"><Users className="h-5 shrink-0 text-[#b9272d]" />Se generará un WhatsApp por destinatario, sin repetir números.</p><button disabled={form.processing} className="rounded-xl bg-[#b9272d] px-5 py-3 text-sm font-bold text-white hover:bg-[#8f252a] disabled:opacity-50">{form.processing ? 'Programando…' : 'Programar aviso'}</button></div>
          </form>
        </section>

        <section className="rounded-3xl border border-white bg-white/90 p-5 shadow-sm sm:p-7"><h2 className="text-xl font-bold text-slate-900">Historial y pendientes</h2><p className="mt-1 text-xs text-slate-500">Las horas se muestran en horario de Perú.</p><div className="mt-4 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-b text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3">Destino</th><th className="px-3 py-3">Programado para (Perú)</th><th className="px-3 py-3">Estado</th><th className="px-3 py-3">Destinatarios</th><th className="px-3 py-3" /></tr></thead><tbody>{avisos.map((aviso) => <tr key={aviso.id} className="border-b border-slate-100"><td className="px-3 py-4"><p className="font-semibold text-slate-800">{aviso.grupo}</p><p className="text-xs text-slate-500">{aviso.subgrupo || 'Todo el grupo'}</p><p className="mt-1 max-w-md truncate text-xs text-slate-500">{aviso.mensaje}</p></td><td className="px-3 py-4 text-slate-600">{formatoFecha(aviso.programado_para)}</td><td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${estadoClass(aviso.estado)}`}>{ESTADOS[aviso.estado] || aviso.estado}</span></td><td className="px-3 py-4 text-slate-600">{aviso.estado === 'enviado' ? aviso.destinatarios_count : '—'}</td><td className="px-3 py-4">{aviso.puede_cancelar && <button type="button" onClick={() => cancelar(aviso)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"><XCircle className="h-4 w-4" />Cancelar</button>}</td></tr>)}{!avisos.length && <tr><td colSpan="5" className="px-3 py-8 text-center text-slate-500">Todavía no hay avisos programados.</td></tr>}</tbody></table></div></section>
      </div>
    </main>
  </AuthenticatedLayout>;
}
