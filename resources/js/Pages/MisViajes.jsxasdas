import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { BriefcaseIcon, CalendarIcon, MapPinIcon, UsersIcon, XMarkIcon, DocumentIcon } from '@heroicons/react/24/outline';

const FILTROS = [
    { id: 'todos', label: 'Todos' },
    { id: 'en_curso', label: 'En curso' },
    { id: 'proximo', label: 'Próximos viajes' },
];

const STATUS_STYLES = {
    en_curso: 'bg-emerald-500 text-white',
    proximo: 'bg-blue-500 text-white',
    finalizado: 'bg-gray-400 text-white',
};

const STATUS_LABELS = {
    en_curso: 'En curso',
    proximo: 'Próximo',
    finalizado: 'Finalizado',
};

const formatDate = (date) => new Date(date).toLocaleDateString('es-PE');

// Componente Modal para documentos del viaje
const DocumentosModal = ({ isOpen, onClose, trip }) => {
    if (!isOpen) return null;

    // Obtener documentos desde el campo documentos_links del grupo
    const documentos = trip?.documentos_links || [];

    // Filtrar documentos disponibles (solo los que tienen URL)
    const documentosDisponibles = documentos.filter(doc => doc.url && doc.url.trim() !== '');

    // Función para determinar las clases del grid según la cantidad de elementos
    const getGridClasses = (count) => {
        if (count === 1) return "grid grid-cols-1 max-w-sm mx-auto gap-4";
        if (count === 2) return "grid grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto gap-4";
        if (count === 3) return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto gap-4";
        return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4";
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2 sm:p-4 backdrop-blur-sm transition-opacity duration-300">
            <div 
                className="bg-white rounded-xl shadow-2xl w-full max-w-xs sm:max-w-2xl lg:max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto transform transition-all duration-300 scale-100"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header del Modal */}
                <div className="flex justify-between items-center p-4 sm:p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
                    <div>
                        <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900">
                            Documentos del Viaje
                        </h2>
                        <p className="text-sm text-gray-600 mt-1">{trip?.paquete?.nombre}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-all duration-200 p-2 hover:bg-gray-100 rounded-lg group"
                    >
                        <XMarkIcon className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
                    </button>
                </div>

                {/* Contenido del Modal */}
                <div className="p-4 sm:p-6 space-y-8">
                    {/* Documentos del viaje */}
                    {documentosDisponibles.length > 0 ? (
                        <div className="space-y-4">

                            <div className={getGridClasses(documentosDisponibles.length)}>
                                {documentosDisponibles.map((doc, index) => (
                                    <div
                                        key={index}
                                        className="group relative bg-white border border-gray-200 rounded-xl p-4 text-center hover:shadow-lg transition-all duration-300 hover:border-red-200 hover:translate-y-[-2px]"
                                    >
                                        <div className="mb-3 relative">
                                            <div className="mx-auto w-14 h-18 sm:w-16 sm:h-20 bg-gradient-to-br from-red-50 to-white rounded-lg border-2 border-red-100 flex flex-col items-center justify-center group-hover:border-red-200 transition-colors duration-300">
                                                <DocumentIcon className="w-7 h-7 sm:w-8 sm:h-8 text-red-500 mb-2 group-hover:scale-110 transition-transform duration-300" />
                                                <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded-full border border-red-100">
                                                    PDF
                                                </span>
                                            </div>
                                        </div>
                                        <h4 className="font-semibold text-gray-900 text-sm mb-4 leading-tight px-2 group-hover:text-gray-700 transition-colors duration-200">
                                            {doc.titulo}
                                        </h4>
                                        <a
                                            href={doc.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full py-2.5 px-4 text-sm font-medium bg-white text-red-600 border-2 border-red-200 rounded-lg hover:bg-red-50 hover:border-red-300 hover:text-red-700 transition-all duration-200 inline-flex items-center justify-center space-x-2 group/btn"
                                        >
                                            <span>Ver documento</span>
                                            <svg className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                        </a>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="text-center py-12">
                            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                <DocumentIcon className="w-12 h-12 text-gray-400" />
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No hay documentos disponibles</h3>
                            <p className="text-gray-500">
                                Aún no se han cargado documentos para este viaje.
                            </p>
                        </div>
                    )}

                    {/* Mensaje informativo */}
                    {documentosDisponibles.length > 0 && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-6">
                            <div className="flex items-start space-x-3">
                                <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center mt-0.5 flex-shrink-0">
                                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                    </svg>
                                </div>
                                <div>
                                    <p className="text-sm text-blue-800 font-medium">
                                        Todos los documentos están disponibles para su descarga
                                    </p>
                                    <p className="text-xs text-blue-600 mt-1">
                                        Haz clic en "Ver documento" para acceder al PDF correspondiente
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const TripCard = ({ trip, onOpenModal }) => (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md">
        <div className="relative h-44 overflow-hidden sm:h-48">
            <img
                src={trip.paquete?.imagen_url || '/imgs/viajebaner.jpg'}
                alt={`${trip.paquete.nombre} - ${trip.paquete.destino}`}
                className="h-full w-full object-cover"
            />
            <span
                className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
                    STATUS_STYLES[trip.status] || 'bg-gray-400 text-white'
                }`}
            >
                {STATUS_LABELS[trip.status] || 'Pendiente'}
            </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
            <h3 className="text-lg font-bold text-slate-900">{trip.paquete.nombre}</h3>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-gray-500">
                <MapPinIcon className="h-4 w-4 shrink-0 text-brand" />
                {trip.paquete.destino}
            </p>

            <div className="my-4 border-t border-gray-100" />

            <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm text-gray-500">
                    <UsersIcon className="h-4 w-4 shrink-0 text-gray-400" />
                    Grupo: {trip.nombre}
                </p>
                <p className="flex items-center gap-2 text-sm text-gray-500">
                    <CalendarIcon className="h-4 w-4 shrink-0 text-gray-400" />
                    {formatDate(trip.fecha_inicio)} - {formatDate(trip.fecha_fin)}
                </p>
            </div>

            {trip.paquete.descripcion && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-gray-500">
                    {trip.paquete.descripcion}
                </p>
            )}

            <div className="mt-auto pt-5">
                <button
                    type="button"
                    onClick={() => onOpenModal(trip)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                    <DocumentIcon className="h-4 w-4" />
                    Ver Documentos
                </button>
            </div>
        </div>
    </article>
);

export default function MisViajes({ auth, viajes = [] }) {
    const [filtroActivo, setFiltroActivo] = useState('todos');
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedTrip, setSelectedTrip] = useState(null);

    const filtrarViajes = (viajes, filtro) => {
        let viajesFiltrados;
        if (filtro === 'todos') {
            viajesFiltrados = viajes;
        } else {
            viajesFiltrados = viajes.filter(viaje => viaje.status === filtro);
        }
        
        // Ordenar por prioridad de estado: en_curso primero, luego proximo, finalmente finalizado
        return viajesFiltrados.sort((a, b) => {
            const statusPriority = {
                'en_curso': 1,
                'proximo': 2,
                'finalizado': 3
            };
            
            const priorityA = statusPriority[a.status] || 4;
            const priorityB = statusPriority[b.status] || 4;
            
            return priorityA - priorityB;
        });
    };

    const viajesFiltrados = filtrarViajes(viajes, filtroActivo);

    const handleOpenModal = (trip) => {
        setSelectedTrip(trip);
        setModalOpen(true);
    };

    const handleCloseModal = () => {
        setModalOpen(false);
        setSelectedTrip(null);
    };

    return (
        <AuthenticatedLayout user={auth.user}>
            <Head title="Mis Viajes" />

            <div className="py-8 sm:py-12">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-8">
                        <div className="mb-8">
                            <div className="mb-3 flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50">
                                    <BriefcaseIcon className="h-6 w-6 text-brand" />
                                </div>
                                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Mis Viajes</h1>
                            </div>
                            <p className="max-w-3xl text-sm leading-relaxed text-gray-500 sm:text-base">
                                En esta área puedes descargar todos los documentos para tu próximo viaje. Además,
                                asegúrate de actualizar tu agenda con los consejos prácticos que hemos preparado para ti.
                            </p>
                            <p className="mt-2 font-semibold text-brand">
                                ¡Explora y prepárate para una experiencia de viaje inolvidable!
                            </p>
                        </div>

                        <div className="mb-8 flex flex-wrap gap-2">
                            {FILTROS.map((filtro) => {
                                const activo = filtroActivo === filtro.id;
                                return (
                                    <button
                                        key={filtro.id}
                                        type="button"
                                        onClick={() => setFiltroActivo(filtro.id)}
                                        className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                                            activo
                                                ? 'bg-brand text-white shadow-sm'
                                                : 'border border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                                        }`}
                                    >
                                        {filtro.label}
                                    </button>
                                );
                            })}
                        </div>

                        {viajesFiltrados.length > 0 ? (
                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {viajesFiltrados.map((viaje) => (
                                    <TripCard key={viaje.id} trip={viaje} onOpenModal={handleOpenModal} />
                                ))}
                            </div>
                        ) : (
                            <div className="py-12 text-center">
                                <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-gray-100">
                                    <MapPinIcon className="h-12 w-12 text-gray-400" />
                                </div>
                                <h3 className="mb-2 text-lg font-medium text-gray-900">No hay viajes disponibles</h3>
                                <p className="text-gray-500">
                                    {filtroActivo === 'todos'
                                        ? 'Aún no tienes viajes registrados.'
                                        : `No tienes viajes ${filtroActivo === 'en_curso' ? 'en curso' : 'próximos'}.`}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <DocumentosModal
                isOpen={modalOpen}
                onClose={handleCloseModal}
                trip={selectedTrip}
            />
        </AuthenticatedLayout>
    );
}