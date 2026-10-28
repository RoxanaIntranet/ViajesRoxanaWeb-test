import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import Card from '@/Components/Card';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import TextInput from '@/Components/TextInput';
import ToggleSwitch from '@/Components/ToggleSwitch';

const ICONOS_MANUALES = [
  { value: 'pin', label: 'Ubicación', glyph: '📍' },
  { value: 'bus', label: 'Bus', glyph: '🚌' },
  { value: 'hotel', label: 'Hotel', glyph: '🏨' },
  { value: 'plane', label: 'Avión', glyph: '✈️' },
  { value: 'activity', label: 'Actividad', glyph: '⭐' },
];

export default function Index({ subgruposGps = [], gruposGps = [], gpsManuales = [] }) {
  const [subgrupoId, setSubgrupoId] = useState('');
  const [gpsUrl, setGpsUrl] = useState('');
  const [gpsActive, setGpsActive] = useState(true);
  const [subgrupoErrors, setSubgrupoErrors] = useState({});
  const [subgrupoSaving, setSubgrupoSaving] = useState(false);
  const [grupoId, setGrupoId] = useState('');
  const [grupoUrl, setGrupoUrl] = useState('');
  const [grupoActive, setGrupoActive] = useState(true);
  const [grupoErrors, setGrupoErrors] = useState({});
  const [grupoSaving, setGrupoSaving] = useState(false);
  const [manual, setManual] = useState({ id: null, nombre: '', icono: 'pin', latitud: '', longitud: '' });
  const [manualErrors, setManualErrors] = useState({});
  const [manualSaving, setManualSaving] = useState(false);
  const subgrupo = subgruposGps.find((item) => String(item.id) === String(subgrupoId));
  const grupo = gruposGps.find((item) => String(item.id) === String(grupoId));

  const selectSubgrupo = (id) => {
    const selected = subgruposGps.find((item) => String(item.id) === String(id));
    setSubgrupoId(id);
    setGpsUrl(selected?.url_mapa || '');
    setGpsActive(selected?.gps_activo ?? true);
    setSubgrupoErrors({});
  };

  const saveSubgrupo = (event) => {
    event.preventDefault();
    if (!subgrupo) return;
    setSubgrupoSaving(true);
    router.patch(route('subgrupos.update-gps', subgrupo.id), { url_mapa: gpsUrl || null, gps_activo: gpsActive }, {
      preserveScroll: true,
      onError: setSubgrupoErrors,
      onSuccess: () => setSubgrupoErrors({}),
      onFinish: () => setSubgrupoSaving(false),
    });
  };

  const selectGrupo = (id) => {
    const selected = gruposGps.find((item) => String(item.id) === String(id));
    setGrupoId(id);
    setGrupoUrl(selected?.url_mapa_gps || '');
    setGrupoActive(selected?.gps_activo ?? true);
    setGrupoErrors({});
  };

  const saveGrupo = (event) => {
    event.preventDefault();
    if (!grupo) return;
    setGrupoSaving(true);
    router.patch(route('grupos.update-gps-device', grupo.id), { url_mapa_gps: grupoUrl || null, gps_activo: grupoActive }, {
      preserveScroll: true,
      onError: setGrupoErrors,
      onSuccess: () => setGrupoErrors({}),
      onFinish: () => setGrupoSaving(false),
    });
  };

  const saveManual = (event) => {
    event.preventDefault();
    setManualSaving(true);
    const options = {
      preserveScroll: true,
      onError: setManualErrors,
      onSuccess: () => {
        setManual({ id: null, nombre: '', icono: 'pin', latitud: '', longitud: '' });
        setManualErrors({});
      },
      onFinish: () => setManualSaving(false),
    };
    if (manual.id) {
      router.patch(route('gps-manual.update', manual.id), manual, options);
    } else {
      router.post(route('gps-manual.store'), manual, options);
    }
  };

  const editarManual = (item) => {
    setManual({ id: item.id, nombre: item.nombre, icono: item.icono || 'pin', latitud: item.latitud, longitud: item.longitud });
    setManualErrors({});
  };

  const eliminarManual = (item) => {
    if (!window.confirm(`¿Eliminar la ubicación manual “${item.nombre}”? También se quitará de los GPS que la estén usando.`)) return;
    router.delete(route('gps-manual.destroy', item.id), { preserveScroll: true });
  };

  return <AuthenticatedLayout>
    <Head title="GPS rápido" />
    <div className="px-3 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#a52329]">GPS rápido</h1>
          <p className="mt-1 text-sm text-slate-600">Configura el enlace de los subgrupos y el GPS en tiempo real de los grupos.</p>
        </div>
        <Card className="mb-6 border-blue-100 shadow-sm">
          <form onSubmit={saveSubgrupo} className="p-4 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">GPS de subgrupos</h2>
            <p className="mb-4 text-sm text-gray-600">Elige un subgrupo para configurar su enlace y habilitar o deshabilitar el seguimiento GPS.</p>
            <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_2fr_auto_auto]">
              <div><InputLabel htmlFor="gps_subgrupo" value="Subgrupo" /><select id="gps_subgrupo" value={subgrupoId} onChange={(event) => selectSubgrupo(event.target.value)} className="mt-1 block w-full rounded-xl border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"><option value="">Selecciona un subgrupo</option>{subgruposGps.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
              <div><InputLabel htmlFor="gps_url" value="Enlace GPS (opcional)" /><TextInput id="gps_url" type="url" value={gpsUrl} onChange={(event) => setGpsUrl(event.target.value)} disabled={!subgrupo} placeholder="https://..." className="mt-1 block w-full" />{gpsManuales.length > 0 && <select aria-label="Usar una ubicación manual" disabled={!subgrupo} defaultValue="" onChange={(event) => { const item = gpsManuales.find((gps) => String(gps.id) === event.target.value); if (item) setGpsUrl(item.url); event.target.value = ''; }} className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-red-500 focus:ring-red-500"><option value="">Usar ubicación manual guardada…</option>{gpsManuales.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select>}<InputError message={subgrupoErrors.url_mapa} className="mt-1" /></div>
              <ToggleSwitch id="gps_enabled" label="Seguimiento GPS" checked={gpsActive} onChange={setGpsActive} disabled={!subgrupo} activeLabel="Habilitado" inactiveLabel="Deshabilitado" />
              <PrimaryButton type="submit" disabled={!subgrupo || subgrupoSaving} className="bg-[#b9272d] hover:bg-[#8f252a]">{subgrupoSaving ? 'Guardando...' : 'Guardar GPS'}</PrimaryButton>
            </div>
          </form>
        </Card>
        <Card className="border-blue-100 shadow-sm">
          <form onSubmit={saveGrupo} className="p-4 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">GPS de grupos</h2>
            <p className="mb-4 text-sm text-gray-600">Escribe el enlace de seguimiento del grupo y decide si estará visible.</p>
            <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_2fr_auto_auto]">
              <div><InputLabel htmlFor="gps_grupo" value="Grupo" /><select id="gps_grupo" value={grupoId} onChange={(event) => selectGrupo(event.target.value)} className="mt-1 block w-full rounded-xl border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"><option value="">Selecciona un grupo</option>{gruposGps.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
              <div><InputLabel htmlFor="grupo_gps_url" value="Enlace GPS (opcional)" /><TextInput id="grupo_gps_url" type="url" value={grupoUrl} onChange={(event) => setGrupoUrl(event.target.value)} disabled={!grupo} placeholder="https://..." className="mt-1 block w-full" />{gpsManuales.length > 0 && <select aria-label="Usar una ubicación manual" disabled={!grupo} defaultValue="" onChange={(event) => { const item = gpsManuales.find((gps) => String(gps.id) === event.target.value); if (item) setGrupoUrl(item.url); event.target.value = ''; }} className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-red-500 focus:ring-red-500"><option value="">Usar ubicación manual guardada…</option>{gpsManuales.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select>}<InputError message={grupoErrors.url_mapa_gps} className="mt-1" /></div>
              <ToggleSwitch id="grupo_gps_enabled" label="Seguimiento GPS" checked={grupoActive} onChange={setGrupoActive} disabled={!grupo} activeLabel="Habilitado" inactiveLabel="Deshabilitado" />
              <PrimaryButton type="submit" disabled={!grupo || grupoSaving} className="bg-[#b9272d] hover:bg-[#8f252a]">{grupoSaving ? 'Guardando...' : 'Guardar GPS del grupo'}</PrimaryButton>
            </div>
          </form>
        </Card>
        <Card className="mt-6 border-blue-100 shadow-sm">
          <form onSubmit={saveManual} className="p-4 sm:p-6">
            <h2 className="text-lg font-semibold text-gray-900">GPS manual</h2>
            <p className="mb-4 text-sm text-gray-600">Crea tu propio enlace desde una ubicación y elige el icono que verá el padre sobre el mapa.</p>
            <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1.3fr_.8fr_1fr_1fr_auto]">
              <div><InputLabel htmlFor="manual_nombre" value="Nombre del punto" /><TextInput id="manual_nombre" value={manual.nombre} onChange={(event) => setManual((prev) => ({ ...prev, nombre: event.target.value }))} placeholder="Ej. Bus principal" className="mt-1 block w-full" /><InputError message={manualErrors.nombre} className="mt-1" /></div>
              <div><InputLabel htmlFor="manual_icono" value="Icono en el mapa" /><select id="manual_icono" value={manual.icono} onChange={(event) => setManual((prev) => ({ ...prev, icono: event.target.value }))} className="mt-1 block w-full rounded-xl border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500">{ICONOS_MANUALES.map((icono) => <option key={icono.value} value={icono.value}>{icono.glyph} {icono.label}</option>)}</select><InputError message={manualErrors.icono} className="mt-1" /></div>
              <div><InputLabel htmlFor="manual_latitud" value="Latitud" /><TextInput id="manual_latitud" type="number" step="any" value={manual.latitud} onChange={(event) => setManual((prev) => ({ ...prev, latitud: event.target.value }))} placeholder="-12.0464" className="mt-1 block w-full" /><InputError message={manualErrors.latitud} className="mt-1" /></div>
              <div><InputLabel htmlFor="manual_longitud" value="Longitud" /><TextInput id="manual_longitud" type="number" step="any" value={manual.longitud} onChange={(event) => setManual((prev) => ({ ...prev, longitud: event.target.value }))} placeholder="-77.0428" className="mt-1 block w-full" /><InputError message={manualErrors.longitud} className="mt-1" /></div>
              <div className="flex gap-2"><PrimaryButton type="submit" disabled={manualSaving} className="bg-[#b9272d] hover:bg-[#8f252a]">{manualSaving ? 'Guardando...' : manual.id ? 'Actualizar punto' : 'Crear enlace'}</PrimaryButton>{manual.id && <button type="button" onClick={() => setManual({ id: null, nombre: '', icono: 'pin', latitud: '', longitud: '' })} className="rounded-xl px-3 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancelar</button>}</div>
            </div>
            {gpsManuales.length > 0 && <div className="mt-6 border-t border-gray-100 pt-4"><h3 className="text-sm font-semibold text-gray-800">Ubicaciones manuales guardadas</h3><div className="mt-3 grid gap-3 md:grid-cols-2">{gpsManuales.map((item) => <div key={item.id} className="rounded-xl border border-gray-200 bg-gray-50 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-gray-900">{ICONOS_MANUALES.find((icono) => icono.value === item.icono)?.glyph || '📍'} {item.nombre}</p><p className="mt-1 text-xs text-gray-600">{item.latitud}, {item.longitud}</p><a href={item.url} target="_blank" rel="noreferrer" className="mt-2 block truncate text-xs font-medium text-[#a52329] hover:underline">Ver enlace del mapa</a></div><div className="flex shrink-0 flex-col gap-1"><button type="button" onClick={() => editarManual(item)} className="rounded-lg px-3 py-2 text-sm font-semibold text-[#a52329] hover:bg-red-50">Editar</button><button type="button" onClick={() => eliminarManual(item)} className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100">Eliminar</button></div></div></div>)}</div></div>}
          </form>
        </Card>
      </div>
    </div>
  </AuthenticatedLayout>;
}
