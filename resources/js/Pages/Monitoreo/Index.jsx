import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';

export default function Index({ subgrupos = [], volver }) {
  return (
    <AuthenticatedLayout header="Monitoreo">
      <Head title="Monitoreo del bus" />

      <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6 sm:py-6">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Monitoreo</h1>
        <p className="mt-1 text-sm text-slate-500">Buses con viaje hoy</p>

        {subgrupos.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-white px-4 py-6 text-center ring-1 ring-slate-200">
            <p className="text-sm text-slate-600">Hoy no hay un subgrupo con viaje en curso.</p>
            {volver && (
              <Link
                href={volver.href}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#b9272d] px-4 text-sm font-semibold text-white"
              >
                {volver.label}
              </Link>
            )}
          </div>
        ) : (
          <ul className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            {subgrupos.map((subgrupo) => (
              <li key={subgrupo.id} className="border-b border-slate-100 last:border-b-0">
                <button
                  type="button"
                  onClick={() => router.visit(route('monitoreo.show', subgrupo.id))}
                  className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-rose-50/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-base font-bold text-slate-900">{subgrupo.nombre}</span>
                    <span className="block truncate text-sm text-slate-500">
                      {[
                        subgrupo.grupo?.nombre,
                        subgrupo.tc?.name ? `TC ${subgrupo.tc.name}` : null,
                        `${subgrupo.inscripciones_count ?? 0} alumnos`,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-lg text-[#b9272d]" aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AuthenticatedLayout>
  );
}
