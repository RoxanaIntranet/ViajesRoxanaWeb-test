import React from 'react';
import { Head } from '@inertiajs/react';

function formatDate(dateString) {
  if (!dateString) return '—';

  return new Date(`${dateString}T00:00:00`).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function InfoRow({ label, value, icon }) {
  return (
    <div className="rounded-xl border border-red-100 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
          <p className="mt-1 text-base font-medium text-gray-900 break-words">{value}</p>
        </div>
      </div>
    </div>
  );
}

export default function Show({ disponible, ficha = null, motivo = null }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-pink-50">
      <Head title={disponible ? ficha?.nombre_completo : 'Ficha no disponible'} />

      <div className="bg-white shadow-lg border-b-4 border-red-500">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-red-500 to-red-600 shadow-lg">
              <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                {disponible ? 'Información del participante' : 'Ficha no disponible'}
              </h1>
              <p className="mt-1 text-sm text-gray-600 sm:text-base">
                {disponible
                  ? 'Datos básicos para contacto de emergencia'
                  : 'No hay información pública para mostrar'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {disponible ? (
          <div className="space-y-4">
            <InfoRow
              label="Nombre completo"
              value={ficha.nombre_completo}
              icon={(
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 15c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              )}
            />

            <InfoRow
              label="Fecha de nacimiento"
              value={formatDate(ficha.fecha_nacimiento)}
              icon={(
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              )}
            />

            <div className="rounded-xl border border-red-100 bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Teléfono de emergencia
                  </p>
                  {ficha.telefonos_emergencia?.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {ficha.telefonos_emergencia.map((telefono) => (
                        <li key={telefono}>
                          <a
                            href={`tel:${telefono}`}
                            className="inline-flex items-center rounded-lg bg-red-50 px-3 py-2 text-base font-medium text-red-700 hover:bg-red-100"
                          >
                            {telefono}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-base text-gray-500">No registrado</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
              <svg className="h-8 w-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-lg font-medium text-gray-900">{motivo}</p>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-8 text-center sm:px-6">
        <p className="text-sm text-gray-500">Viajes Roxana</p>
      </div>
    </div>
  );
}
