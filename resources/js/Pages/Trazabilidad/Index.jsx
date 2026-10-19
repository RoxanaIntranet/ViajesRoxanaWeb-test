import React, { useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Swal from 'sweetalert2';

const SubgrupoCard = ({ subgrupo, onClick, textoAccion = 'Clic para enviar mensaje a padres' }) => {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <div
      onClick={() => onClick(subgrupo)}
      className="relative h-full cursor-pointer overflow-hidden rounded-2xl border border-red-100/80 bg-white/95 p-5 shadow-[0_10px_30px_rgba(85,25,28,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-red-200 hover:shadow-[0_16px_38px_rgba(143,37,42,0.14)] active:translate-y-0 group lg:p-6"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27]" />
      <div className="flex items-center justify-between mb-4">
        <h3 className="truncate text-lg font-bold text-slate-900 transition-colors duration-200 group-hover:text-[#a52329] lg:text-xl">
          {subgrupo.nombre}
        </h3>
        <div className="flex items-center bg-green-100 px-2 py-1 lg:px-3 lg:py-1.5 rounded-full">
          <div className="w-2 h-2 bg-green-500 rounded-full mr-1"></div>
          <span className="text-xs lg:text-sm font-medium text-green-700">Activo</span>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center text-sm lg:text-base text-gray-600">
          <div className="mr-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-red-50 lg:h-10 lg:w-10">
            <svg className="h-4 w-4 text-[#b9272d] lg:h-5 lg:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <div>
            <p className="font-medium">{subgrupo.grupo?.nombre || 'Sin grupo'}</p>
            <p className="text-xs lg:text-sm text-gray-500">
              TC: {subgrupo.tc?.name || 'Sin asignar'}
            </p>
          </div>
        </div>

        <div className="flex items-center text-sm lg:text-base text-gray-600">
          <div className="mr-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-rose-50 lg:h-10 lg:w-10">
            <svg className="h-4 w-4 text-rose-600 lg:h-5 lg:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a2 2 0 012-2h4a2 2 0 012 2v4m-6 0V6a2 2 0 012-2h4a2 2 0 012 2v1m-6 0h8m-8 0H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V9a2 2 0 00-2-2h-2m-8 0V7a2 2 0 012-2h4a2 2 0 012 2v0" />
            </svg>
          </div>
          <div>
            <p className="font-medium">{subgrupo.grupo?.paquete?.nombre || 'Sin paquete'}</p>
            <p className="text-xs lg:text-sm text-gray-500">{subgrupo.grupo?.paquete?.destino || 'Sin destino'}</p>
          </div>
        </div>

        <div className="flex items-center text-sm lg:text-base text-gray-600">
          <div className="mr-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-orange-50 lg:h-10 lg:w-10">
            <svg className="h-4 w-4 text-orange-600 lg:h-5 lg:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a2 2 0 012-2h4a2 2 0 012 2v4m-6 0V6a2 2 0 012-2h4a2 2 0 012 2v1m-6 0h8m-8 0H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V9a2 2 0 00-2-2h-2m-8 0V7a2 2 0 012-2h4a2 2 0 012 2v0" />
            </svg>
          </div>
          <div>
            <p className="font-medium">Duración del viaje</p>
            <p className="text-xs lg:text-sm text-gray-500">
              {subgrupo.grupo?.fecha_inicio && subgrupo.grupo?.fecha_fin
                ? `${formatDate(subgrupo.grupo.fecha_inicio)} - ${formatDate(subgrupo.grupo.fecha_fin)}`
                : 'Sin fechas'}
            </p>
          </div>
        </div>

        <div className="flex items-center text-sm lg:text-base text-gray-600">
          <div className="mr-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-red-50 lg:h-10 lg:w-10">
            <svg className="h-4 w-4 text-[#a52329] lg:h-5 lg:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <div>
            <p className="font-medium">Inscritos</p>
            <p className="text-xs lg:text-sm text-gray-500">
              {subgrupo.inscripciones_count ?? 0} niño(s)
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-red-100 pt-4 lg:mt-6">
        <div className="flex items-center justify-between">
<<<<<<< HEAD
          <span className="text-xs lg:text-sm text-gray-500 font-medium">Clic para enviar mensaje a padres</span>
          <div className="flex items-center font-semibold text-[#b9272d] transition-transform duration-200 group-hover:translate-x-1">
=======
          <span className="text-xs lg:text-sm text-gray-500 font-medium">{textoAccion}</span>
          <div className="flex items-center text-blue-500 group-hover:translate-x-1 transition-transform duration-200">
>>>>>>> origin/test
            <span className="hidden lg:inline text-sm font-medium mr-2">Enviar</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function Index({ subgruposActivos = [], modo = 'padres' }) {
  const { flash } = usePage().props;
  const esAlumnos = modo === 'alumnos';

  useEffect(() => {
    if (flash?.success) {
      Swal.fire({
        icon: 'success',
        title: esAlumnos ? 'Mensaje programado' : 'Aviso registrado',
        text: flash.success,
        confirmButtonColor: '#b9272d',
      });
    }
  }, [flash?.success, esAlumnos]);

  const handleSubgrupoClick = (subgrupo) => {
    router.visit(route(esAlumnos ? 'mensajes-alumnos.mensaje' : 'trazabilidad.mensaje', subgrupo.id));
  };

  return (
    <AuthenticatedLayout header={esAlumnos ? 'Mensajes a alumnos' : 'Trazabilidad'}>
      <Head title={`${esAlumnos ? 'Mensajes a alumnos' : 'Trazabilidad'} - Subgrupos activos`} />

      <div className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50/50 to-amber-50/70 py-6 lg:py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] px-5 py-6 text-white shadow-[0_16px_40px_rgba(143,37,42,0.2)] lg:px-8 lg:py-8">
            <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full border border-white/20 bg-white/5" />
            <div className="absolute -bottom-20 right-20 h-36 w-36 rounded-full bg-orange-300/10 blur-2xl" />
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
              <div className="relative mb-4 lg:mb-0">
                <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-red-50">
                  <span className="h-2 w-2 rounded-full bg-orange-300" />
                  Seguimiento de viajes
                </span>
                <h1 className="text-2xl font-bold lg:text-3xl">Subgrupos activos hoy</h1>
                <p className="mt-1 text-sm capitalize text-red-50/90 lg:text-base">
                  {new Date().toLocaleDateString('es-ES', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <div className="relative w-fit rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur-sm lg:px-5">
                <span className="text-sm font-semibold text-white lg:text-base">
                  {subgruposActivos.length} {subgruposActivos.length === 1 ? 'subgrupo' : 'subgrupos'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {subgruposActivos.length === 0 ? (
            <div className="text-center py-12 lg:py-20">
              <div className="mx-auto max-w-md rounded-3xl border border-red-100 bg-white/95 p-8 shadow-[0_14px_36px_rgba(85,25,28,0.1)] lg:max-w-lg lg:p-12">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#b9272d]">
                  <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3M5 11h14M7 21h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-lg lg:text-2xl font-semibold text-gray-900 mb-3">No hay subgrupos activos hoy</h3>
                <p className="text-gray-600 text-sm lg:text-base mb-6 lg:mb-8">
                  No se encontraron subgrupos con viajes en curso en la fecha de hoy.
                </p>
                <Link
                  href={route('subgrupos.index')}
                  className="inline-flex items-center rounded-xl bg-[#b9272d] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-[#8f252a] lg:text-base"
                >
                  Ver todos los subgrupos
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6">
              {subgruposActivos.map((subgrupo) => (
                <SubgrupoCard
                  key={subgrupo.id}
                  subgrupo={subgrupo}
                  onClick={handleSubgrupoClick}
                  textoAccion={esAlumnos ? 'Clic para enviar mensaje a alumnos' : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
