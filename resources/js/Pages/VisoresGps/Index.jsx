import { Head, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPinned, Pencil, Plus, Trash2 } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';

const EMPTY = { id: null, nombre: '', destino: 'subgrupo', grupo_id: '', subgrupo_id: '', url_origen: '' };

function isUrl(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export default function Index({ grupos = [], subgrupos = [], visores = [] }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(null);
  const isSubgrupo = form.destino === 'subgrupo';
  const targets = useMemo(() => isSubgrupo ? subgrupos : grupos, [isSubgrupo, subgrupos, grupos]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const selectDestination = (destino) => {
    setForm((current) => ({ ...current, destino, grupo_id: '', subgrupo_id: '', url_origen: '' }));
    setErrors({});
  };
  const selectTarget = (id) => {
    const target = targets.find((item) => String(item.id) === String(id));
    const url = isSubgrupo
      ? target?.url_mapa
      : (target?.url_mapa_gps || target?.url_mapa_equipaje || '');
    setForm((current) => ({
      ...current,
      grupo_id: isSubgrupo ? '' : id,
      subgrupo_id: isSubgrupo ? id : '',
      url_origen: url || current.url_origen,
    }));
    setErrors({});
  };
  const reset = () => { setForm(EMPTY); setErrors({}); };
  const edit = (visor) => {
    setForm({
      id: visor.id,
      nombre: visor.nombre || '',
      destino: visor.destino,
      grupo_id: visor.grupo_id || '',
      subgrupo_id: visor.subgrupo_id || '',
      url_origen: visor.url_origen || '',
    });
    setErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const save = (event) => {
    event.preventDefault();
    setSaving(true);
    const options = {
      preserveScroll: true,
      onError: setErrors,
      onSuccess: reset,
      onFinish: () => setSaving(false),
    };
    if (form.id) router.patch(route('gps-visor.update', form.id), form, options);
    else router.post(route('gps-visor.store'), form, options);
  };
  const copy = async (url, id) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1800);
    } catch { window.prompt('Copia este enlace:', url); }
  };
  const remove = (visor) => {
    if (!window.confirm(`¿Eliminar el visor “${visor.nombre}”? También se retirará de su grupo o subgrupo.`)) return;
    router.delete(route('gps-visor.destroy', visor.id), { preserveScroll: true, onSuccess: () => form.id === visor.id && reset() });
  };
  const selected = targets.find((item) => String(item.id) === String(isSubgrupo ? form.subgrupo_id : form.grupo_id));
  const hasTarget = Boolean(isSubgrupo ? form.subgrupo_id : form.grupo_id);

  return <AuthenticatedLayout>
    <Head title="Visores GPS públicos" />
    <div className="px-3 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#a52329]"><MapPinned />Visores GPS públicos</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">Crea un enlace fijo de Viajes Roxana por grupo o subgrupo. Puedes cambiar el GPS que muestra cuando quieras, sin reenviar el enlace a las familias.</p>
        </div>

        <Card className="border-red-100 shadow-sm">
          <form onSubmit={save} className="p-4 sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold text-gray-900">{form.id ? 'Editar visor' : 'Crear visor GPS'}</h2><p className="mt-1 text-sm text-gray-600">El visor se vincula automáticamente al destino elegido.</p></div>{form.id && <button type="button" onClick={reset} className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancelar</button>}</div>
            <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
              <div className="space-y-4">
                <div><InputLabel value="Se mostrará en" /><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => selectDestination('subgrupo')} className={`rounded-xl border px-3 py-3 text-sm font-semibold ${isSubgrupo ? 'border-[#b9272d] bg-red-50 text-[#a52329]' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>Alumnos de un subgrupo</button><button type="button" onClick={() => selectDestination('grupo')} className={`rounded-xl border px-3 py-3 text-sm font-semibold ${!isSubgrupo ? 'border-[#b9272d] bg-red-50 text-[#a52329]' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>Equipaje de un grupo</button></div></div>
                <div><InputLabel htmlFor="visor_target" value={isSubgrupo ? 'Subgrupo' : 'Grupo'} /><select id="visor_target" value={isSubgrupo ? form.subgrupo_id : form.grupo_id} onChange={(event) => selectTarget(event.target.value)} className="mt-1 block w-full rounded-xl border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"><option value="">Selecciona {isSubgrupo ? 'un subgrupo' : 'un grupo'}</option>{targets.map((target) => <option key={target.id} value={target.id}>{isSubgrupo ? `${target.grupo?.nombre ? `${target.grupo.nombre} · ` : ''}${target.nombre}` : target.nombre}</option>)}</select><InputError message={isSubgrupo ? errors.subgrupo_id : errors.grupo_id} className="mt-1" /></div>
                <div><InputLabel htmlFor="visor_nombre" value="Nombre interno (opcional)" /><TextInput id="visor_nombre" value={form.nombre} onChange={(event) => set('nombre', event.target.value)} placeholder={selected ? `GPS de ${selected.nombre}` : 'Ej. Bus principal'} className="mt-1 block w-full" /><InputError message={errors.nombre} className="mt-1" /></div>
                <div><InputLabel htmlFor="visor_url" value="GPS que mostrará este visor" /><TextInput id="visor_url" type="url" value={form.url_origen} onChange={(event) => set('url_origen', event.target.value)} placeholder="https://..." className="mt-1 block w-full" /><p className="mt-1 text-xs text-gray-500">Puedes pegar el enlace externo o uno de los mapas manuales de la aplicación.</p><InputError message={errors.url_origen} className="mt-1" /></div>
                <PrimaryButton type="submit" disabled={saving || !hasTarget} className="bg-[#b9272d] hover:bg-[#8f252a]">{saving ? 'Guardando...' : form.id ? 'Actualizar visor' : 'Crear y vincular visor'}</PrimaryButton>
              </div>
              <div className="min-h-[26rem] overflow-hidden rounded-2xl border border-red-100 bg-slate-50 shadow-inner"><div className="border-b border-red-100 bg-white px-4 py-3"><p className="text-sm font-semibold text-gray-800">Vista previa del mapa</p><p className="text-xs text-gray-500">Esto es lo que verá la familia mediante el enlace público.</p></div>{isUrl(form.url_origen) ? <iframe src={form.url_origen} title="Vista previa GPS" className="h-[23rem] w-full bg-white" /> : <div className="flex h-[23rem] items-center justify-center px-8 text-center text-sm text-gray-500">Selecciona el destino y pega un enlace GPS válido para ver la vista previa.</div>}</div>
            </div>
          </form>
        </Card>

        <section className="mt-6"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold text-gray-900">Enlaces creados</h2><span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-[#a52329]">{visores.length} visor{visores.length === 1 ? '' : 'es'}</span></div>{visores.length === 0 ? <Card className="border-dashed border-gray-300 p-8 text-center text-sm text-gray-600">Aún no hay visores. Crea uno y quedará listo para compartir.</Card> : <div className="grid gap-4 lg:grid-cols-2">{visores.map((visor) => <Card key={visor.id} className="border-gray-200 p-4 shadow-sm"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="font-semibold text-gray-900">{visor.nombre}</p><p className="mt-1 text-sm text-gray-600">{visor.destino === 'subgrupo' ? 'Alumnos · ' : 'Equipaje · '}{visor.destino_nombre || 'Destino eliminado'}</p><div className="mt-3 flex min-w-0 items-center gap-2 rounded-lg bg-gray-50 p-2"><code className="min-w-0 flex-1 truncate text-xs text-gray-700">{visor.public_url}</code><button type="button" onClick={() => copy(visor.public_url, visor.id)} className="rounded-md p-2 text-[#a52329] hover:bg-red-50" title="Copiar enlace" aria-label="Copiar enlace">{copied === visor.id ? '✓' : <Copy className="h-4 w-4" />}</button><a href={visor.public_url} target="_blank" rel="noreferrer" className="rounded-md p-2 text-[#a52329] hover:bg-red-50" title="Abrir enlace" aria-label="Abrir enlace"><ExternalLink className="h-4 w-4" /></a></div></div><div className="flex shrink-0 flex-col gap-1"><button type="button" onClick={() => edit(visor)} className="rounded-lg px-3 py-2 text-sm font-semibold text-[#a52329] hover:bg-red-50"><Pencil className="mr-1 inline h-4 w-4" />Editar</button><button type="button" onClick={() => remove(visor)} className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"><Trash2 className="mr-1 inline h-4 w-4" />Eliminar</button></div></div></Card>)}</div>}</section>
      </div>
    </div>
  </AuthenticatedLayout>;
}
