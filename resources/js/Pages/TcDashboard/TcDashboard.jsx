import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { CalendarIcon, MapPinIcon, UsersIcon, ClockIcon } from '@heroicons/react/24/outline';

const statusLabels = {
    en_curso: 'En Curso',
    proximo: 'Próximo',
    finalizado: 'Finalizado',
};

const statusClasses = {
    en_curso: 'bg-green-100 text-green-800',
    proximo: 'bg-blue-100 text-blue-800',
    finalizado: 'bg-gray-100 text-gray-800',
};

const StatCard = ({ title, value, helper, colorClass }) => (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className="mt-2 flex items-end justify-between">
            <p className="text-3xl font-bold text-gray-900">{value}</p>
            {helper && (
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colorClass}`}>
                    {helper}
                </span>
            )}
        </div>
    </div>
);

const SubgrupoCard = ({ subgrupo }) => (
    <Link
        href={route('dashboard-tc.subgrupo.show', subgrupo.id)}
        className="block bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-300 hover:translate-y-[-2px] cursor-pointer"
    >
        <div className="relative h-48 overflow-hidden">
            <img
                src="/imgs/viajebaner.jpg"
                alt={`Imagen de ${subgrupo.paquete.nombre} - ${subgrupo.paquete.destino}`}
                className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
            />
            <div className="absolute inset-0 bg-black bg-opacity-20"></div>
            <div className="absolute top-4 right-4">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusClasses[subgrupo.status] || 'bg-gray-100 text-gray-800'}`}>
                    {statusLabels[subgrupo.status] || 'Pendiente'}
                </span>
            </div>
            <div className="absolute bottom-4 left-4 text-white">
                <h3 className="text-xl font-bold drop-shadow-lg">{subgrupo.paquete.nombre}</h3>
                <p className="text-sm opacity-90 flex items-center drop-shadow-lg">
                    <MapPinIcon className="w-4 h-4 mr-1" />
                    {subgrupo.paquete.destino}
                </p>
            </div>
        </div>

        <div className="p-6">
            <div className="space-y-3 mb-4">
                <div className="flex items-center text-gray-600">
                    <UsersIcon className="w-5 h-5 mr-2" />
                    <span className="text-sm">Subgrupo: {subgrupo.nombre}</span>
                </div>

                <div className="flex items-center text-gray-600">
                    <UsersIcon className="w-5 h-5 mr-2" />
                    <span className="text-sm">Grupo: {subgrupo.grupo_nombre}</span>
                </div>

                <div className="flex items-center text-gray-600">
                    <CalendarIcon className="w-5 h-5 mr-2" />
                    <span className="text-sm">
                        {new Date(subgrupo.fecha_inicio).toLocaleDateString('es-ES')} - {new Date(subgrupo.fecha_fin).toLocaleDateString('es-ES')}
                    </span>
                </div>

                <div className="flex items-center text-gray-600">
                    <ClockIcon className="w-5 h-5 mr-2" />
                    <span className="text-sm">
                        Inscritos: {subgrupo.inscripciones_count} / {subgrupo.capacidad_maxima || 'Sin límite'}
                    </span>
                </div>
            </div>

            <p className="text-gray-700 text-sm line-clamp-2">
                {subgrupo.paquete.descripcion}
            </p>

            <p className="mt-4 text-sm font-medium text-red-600">
                Ver detalle del subgrupo →
            </p>
        </div>
    </Link>
);

export default function TcDashboard({ auth, subgrupos = [], totales = {} }) {
    const [filtroActivo, setFiltroActivo] = useState('todos');

    const subgruposFiltrados = subgrupos.filter((subgrupo) => {
        return filtroActivo === 'todos' || subgrupo.status === filtroActivo;
    });

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Dashboard TC</h2>}
        >
            <Head title="Dashboard TC" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                    <div className="mb-8">
                        <h1 className="text-3xl font-bold text-gray-900 mb-2">
                            Hola, {auth.user.name}
                        </h1>
                        <p className="text-gray-600">
                            Estos son los subgrupos activos donde estás asignado como Tour Coordinador.
                        </p>
                        <Link
                            href={route('monitoreo.index')}
                            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#b9272d] px-4 text-sm font-semibold text-white"
                        >
                            Monitoreo de mis buses
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
                        <StatCard title="Subgrupos" value={totales.subgrupos || 0} />
                        <StatCard title="En curso" value={totales.en_curso || 0} />
                        <StatCard title="Próximos" value={totales.proximos || 0} />
                        <StatCard title="Finalizados" value={totales.finalizados || 0} />
                        <StatCard title="Inscritos" value={totales.inscritos || 0} />
                    </div>

                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg">
                        <div className="p-6 text-gray-900">
                            <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold text-gray-900">Mis subgrupos</h2>
                                    <p className="text-gray-600">
                                        Revise sus subgrupos asignados y la cantidad de inscritos.
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {[
                                        ['todos', 'Todos'],
                                        ['en_curso', 'En Curso'],
                                        ['proximo', 'Próximos'],
                                        ['finalizado', 'Finalizados'],
                                    ].map(([value, label]) => (
                                        <button
                                            key={value}
                                            onClick={() => setFiltroActivo(value)}
                                            className={`px-4 py-2.5 rounded-full text-sm font-medium transition-all duration-200 ${
                                                filtroActivo === value
                                                    ? 'bg-red-600 text-white shadow-md'
                                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {subgruposFiltrados.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {subgruposFiltrados.map((subgrupo) => (
                                        <SubgrupoCard key={subgrupo.id} subgrupo={subgrupo} />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                        <MapPinIcon className="w-12 h-12 text-gray-400" />
                                    </div>
                                    <h3 className="text-lg font-medium text-gray-900 mb-2">No hay subgrupos disponibles</h3>
                                    <p className="text-gray-500">
                                        No tienes subgrupos asignados para el filtro seleccionado.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
