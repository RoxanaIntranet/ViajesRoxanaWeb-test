import { Head, Link } from '@inertiajs/react';
import { Radio } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

export default function Index({ grupos = [] }) {
  const algunoActivo = grupos.some((grupo) => grupo.activo);

  return (
    <AuthenticatedLayout header="Modos NFC">
      <Head title="Modos NFC" />

      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-rose-50 via-orange-50/70 to-amber-50 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-3 sm:px-6">
          <section className="rounded-3xl bg-gradient-to-br from-[#8f252a] via-[#b9272d] to-[#d52e27] px-5 py-6 text-white">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-semibold">
              <Radio className="h-4 w-4" /> Operación en tiempo real
            </div>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Mensajes automáticos al escanear</h1>
            <p className="mt-2 text-sm text-red-50/90">Elige el grupo del viaje. Cada subgrupo puede tener su mensaje activo o quedar desactivado.</p>
          </section>

          <section className="rounded-2xl border border-white bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold text-slate-950">{algunoActivo ? 'Hay modos NFC activos' : 'Modo NFC desactivado'}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {algunoActivo
                ? 'Entra al grupo para ver qué subgrupo está encendido y cuál no.'
                : 'Mientras no actives un mensaje, el escaneo solo abre la ficha.'}
            </p>
          </section>

          {grupos.length === 0 ? (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-600 ring-1 ring-slate-200">
              Hoy no hay un grupo con viaje en curso.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
              {grupos.map((grupo) => (
                <li key={grupo.id} className="border-b border-slate-100 last:border-b-0">
                  <Link href={route('nfc-modes.grupo', grupo.id)} className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-rose-50/60">
                    <span className="min-w-0">
                      <span className="block truncate text-base font-bold text-slate-900">{grupo.nombre}</span>
                      <span className="block truncate text-sm text-slate-500">
                        {[grupo.destino, `${grupo.subgrupos_count ?? 0} subgrupos`].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${grupo.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                      {grupo.activo ? 'ACTIVO' : 'DESACTIVADO'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
