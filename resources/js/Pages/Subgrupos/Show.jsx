import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import Card from '@/Components/Card';
import ModalAssignInscripciones from '@/Components/ModalAssignInscripciones';
import { formatDateRange } from '@/utils/dateUtils';
import { showDelete, showSuccess, showError } from '@/utils/swal';
import { TIPO_BODEGA, TIPO_CABINA, etiquetaTipoMaleta } from '@/utils/tipoMaleta';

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

const getTipoEncargadoLabel = (tipo) => {
    const tipos = {
        padre: 'Padre',
        madre: 'Madre',
        tutor_legal: 'Tutor Legal',
        familiar: 'Familiar',
        otro: 'Otro',
    };
    return tipos[tipo] || tipo;
};

const getSafePercentage = (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return 0;
    return Math.max(0, Math.min(100, Math.round(parsed)));
};

const InfoField = ({ label, children, className = '' }) => (
    <div className={className}>
        <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</dt>
        <dd className="mt-0.5 text-sm text-gray-900">{children || '—'}</dd>
    </div>
);

const SectionTitle = ({ children }) => (
    <h4 className="text-xs font-semibold uppercase tracking-wide text-red-600 border-b border-gray-100 pb-1.5 mb-2">
        {children}
    </h4>
);

const PercentagePill = ({ label, value, colorClass }) => (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${colorClass}`}>
        {label}: {getSafePercentage(value)}%
    </span>
);

const LuggageIcons = ({ smallCount = 0, largeCount = 0, cabinaKg = null, bodegaKg = null }) => {
    if (smallCount === 0 && largeCount === 0) {
        return <span className="text-xs text-gray-400">—</span>;
    }

    return (
        <div className="flex items-center gap-1">
            {Array.from({ length: smallCount }).map((_, index) => (
                <span key={`small-${index}`} title={etiquetaTipoMaleta(TIPO_CABINA, cabinaKg)}>
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h10a2 2 0 012 2v8a2 2 0 01-2 2H7a2 2 0 01-2-2V9a2 2 0 012-2zm3-2h4v2h-4V5zM9 11v4m6-4v4" />
                    </svg>
                </span>
            ))}
            {Array.from({ length: largeCount }).map((_, index) => (
                <span key={`large-${index}`} title={etiquetaTipoMaleta(TIPO_BODEGA, bodegaKg)}>
                    <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 7h12a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V9a2 2 0 012-2zm4-3h4v3h-4V4zM9 12v5m6-5v5" />
                    </svg>
                </span>
            ))}
        </div>
    );
};

const EncargadoBlock = ({ title, tipo, nombre, celular, email, variant = 'green' }) => {
    const colors = {
        green: 'bg-green-50/60 border-green-100',
        amber: 'bg-amber-50/60 border-amber-100',
    };

    return (
        <div className={`rounded-md border p-2.5 ${colors[variant]}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 mb-1.5">{title}</p>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <div>
                    <dt className="text-gray-400">Tipo</dt>
                    <dd className="font-medium text-gray-800">{getTipoEncargadoLabel(tipo)}</dd>
                </div>
                <div>
                    <dt className="text-gray-400">Celular</dt>
                    <dd className="font-medium text-gray-800">{celular}</dd>
                </div>
                <div className="col-span-2">
                    <dt className="text-gray-400">Nombre</dt>
                    <dd className="font-medium text-gray-800">{nombre}</dd>
                </div>
                {email && (
                    <div className="col-span-2">
                        <dt className="text-gray-400">Email</dt>
                        <dd className="font-medium text-gray-800 break-all">{email}</dd>
                    </div>
                )}
            </dl>
        </div>
    );
};

export default function Show({
    subgrupo,
    inscripciones = {},
    inscripcionesDisponibles = [],
    participantesPendientes = [],
    participantesDisponibles = [],
    filters = {},
    from = null,
}) {
    const [search, setSearch] = useState(filters.search || '');
    const [showAssignModal, setShowAssignModal] = useState(false);
    const queryFromGrupo = from === 'grupo' ? { from: 'grupo' } : {};

    const handleSearch = (e) => {
        e.preventDefault();
        router.get(route('subgrupos.show', subgrupo.id), { search, ...queryFromGrupo }, {
            preserveState: true,
            replace: true,
        });
    };

    const clearSearch = () => {
        setSearch('');
        router.get(route('subgrupos.show', subgrupo.id), queryFromGrupo, {
            preserveState: true,
            replace: true,
        });
    };

    const confirmUnassign = async (inscripcion) => {
        const result = await showDelete(
            `¿Retirar a "${inscripcion.hijo.nombres}" del subgrupo?`,
            'La inscripción al grupo se conservará.'
        );

        if (result.isConfirmed) {
            router.patch(route('inscripciones.update-subgrupo', inscripcion.id), {
                subgrupo_id: null,
            }, {
                preserveScroll: true,
                onSuccess: () => {
                    showSuccess('Asignación retirada', 'El participante continúa inscrito en el grupo.');
                },
                onError: (errors) => {
                    showError('Error', errors.subgrupo_id || 'No se pudo retirar la asignación.');
                },
            });
        }
    };

    const confirmUnassignParticipante = async (participante) => {
        const result = await showDelete(
            `¿Retirar a "${participante.nombres}" del subgrupo?`,
            'La plaza seguirá en el padrón y podrá asignarse nuevamente.'
        );

        if (result.isConfirmed) {
            router.patch(route('participantes.update-subgrupo', participante.id), {
                subgrupo_id: null,
            }, {
                preserveScroll: true,
                onSuccess: () => showSuccess('Asignación retirada', 'El participante continúa preinscrito.'),
                onError: (errors) => showError('Error', errors.subgrupo_id || 'No se pudo retirar la asignación.'),
            });
        }
    };

    const calculateAge = (fechaNacimiento) => {
        if (!fechaNacimiento) return 'N/A';
        const today = new Date();
        const birthDate = new Date(fechaNacimiento);
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return `${age} años`;
    };

    const formatDocumentType = (tipo) => {
        const tipos = {
            cedula: 'C.C.',
            tarjeta_identidad: 'T.I.',
            cedula_extranjeria: 'C.E.',
            pasaporte: 'Pasaporte',
            registro_civil: 'R.C.',
            dni: 'DNI',
        };
        return tipos[tipo] || tipo;
    };

    const grupo = subgrupo.grupo;
    const paquete = grupo?.paquete;
    const totalInscritos = inscripciones.total || 0;
    const totalPendientes = participantesPendientes.length;
    const ocupacionOperativa = subgrupo.ocupacion_operativa ?? (totalInscritos + totalPendientes);
    const capacidad = subgrupo.capacidad_maxima || 0;
    const ocupacion = capacidad > 0 ? Math.min((ocupacionOperativa / capacidad) * 100, 100) : 0;
    const cameFromGrupo = from === 'grupo' && grupo?.id;
    const backHref = cameFromGrupo ? route('grupos.show', grupo.id) : route('subgrupos.index');
    const backLabel = cameFromGrupo ? 'Volver al grupo' : 'Volver a Subgrupos';

    return (
        <AuthenticatedLayout
            header={<h2 className="font-semibold text-lg text-gray-800 leading-tight">Detalle del subgrupo</h2>}
        >
            <Head title={`Subgrupo: ${subgrupo.nombre}`} />

            <div className="px-3 sm:px-4 py-4">
                <div className="w-full max-w-screen-xl mx-auto space-y-4">
                    {/* Header compacto */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                            <Link
                                href={backHref}
                                className="inline-flex items-center text-xs text-gray-500 hover:text-red-600 transition-colors"
                            >
                                <svg className="w-3.5 h-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                                {backLabel}
                            </Link>
                            <h2 className="text-lg font-bold text-red-600 truncate">{subgrupo.nombre}</h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {subgrupo.status && (
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusClasses[subgrupo.status] || 'bg-gray-100 text-gray-800'}`}>
                                    {statusLabels[subgrupo.status] || subgrupo.status}
                                </span>
                            )}
                            <Link href={route('subgrupos.edit', subgrupo.id)}>
                                <SecondaryButton className="px-3 py-1.5 text-sm gap-1.5">
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                    </svg>
                                    Editar
                                </SecondaryButton>
                            </Link>
                            <PrimaryButton
                                onClick={() => setShowAssignModal(true)}
                                className="px-3 py-1.5 text-sm bg-red-600 hover:bg-red-700 gap-1.5"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                Asignar participantes
                            </PrimaryButton>
                        </div>
                    </div>

                    {/* Información: paquete, grupo y subgrupo */}
                    <Card>
                        <div className="px-3 sm:px-4 py-3">
                            <h3 className="text-sm font-semibold text-gray-900 mb-3">Información del viaje</h3>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                <section>
                                    <SectionTitle>Paquete</SectionTitle>
                                    <dl className="space-y-2">
                                        <InfoField label="Nombre">{paquete?.nombre}</InfoField>
                                        <InfoField label="Destino">{paquete?.destino}</InfoField>
                                        {paquete?.descripcion && (
                                            <InfoField label="Descripción">
                                                <span className="line-clamp-2 text-gray-600">{paquete.descripcion}</span>
                                            </InfoField>
                                        )}
                                    </dl>
                                </section>

                                <section>
                                    <SectionTitle>Grupo</SectionTitle>
                                    <dl className="space-y-2">
                                        <InfoField label="Nombre">{grupo?.nombre}</InfoField>
                                        {grupo?.codigo && <InfoField label="Código">{grupo.codigo}</InfoField>}
                                        <InfoField label="Fechas">
                                            {grupo ? formatDateRange(grupo.fecha_inicio, grupo.fecha_fin) : '—'}
                                        </InfoField>
                                        <InfoField label="Capacidad del grupo">
                                            {grupo?.capacidad ? `${grupo.capacidad} personas` : '—'}
                                        </InfoField>
                                    </dl>
                                </section>

                                <section>
                                    <SectionTitle>Subgrupo</SectionTitle>
                                    <dl className="space-y-2">
                                        <InfoField label="Nombre">{subgrupo.nombre}</InfoField>
                                        <InfoField label="Tour coordinador">
                                            {subgrupo.tc?.name || '—'}
                                        </InfoField>
                                        <InfoField label="Inscritos">
                                            <span className="font-medium">
                                                {ocupacionOperativa}/{capacidad || '∞'}
                                            </span>
                                            {totalPendientes > 0 && (
                                                <span className="ml-1 text-xs text-amber-700">
                                                    ({totalPendientes} pendiente{totalPendientes === 1 ? '' : 's'})
                                                </span>
                                            )}
                                            {capacidad > 0 && (
                                                <div className="mt-1 w-full max-w-[140px] bg-gray-200 rounded-full h-1.5">
                                                    <div
                                                        className="bg-red-600 h-1.5 rounded-full"
                                                        style={{ width: `${ocupacion}%` }}
                                                    />
                                                </div>
                                            )}
                                        </InfoField>
                                        {subgrupo.descripcion && (
                                            <InfoField label="Descripción">
                                                <span className="line-clamp-2 text-gray-600">{subgrupo.descripcion}</span>
                                            </InfoField>
                                        )}
                                    </dl>
                                </section>
                            </div>

                            {(subgrupo.nombre_encargado_principal || subgrupo.nombre_encargado_secundario) && (
                                <div className="mt-3 pt-3 border-t border-gray-100">
                                    <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 mb-2">Encargados</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {subgrupo.nombre_encargado_principal && (
                                            <EncargadoBlock
                                                title="Encargado principal"
                                                tipo={subgrupo.tipo_encargado_principal}
                                                nombre={subgrupo.nombre_encargado_principal}
                                                celular={subgrupo.celular_encargado_principal}
                                                email={subgrupo.email_encargado_principal}
                                                variant="green"
                                            />
                                        )}
                                        {subgrupo.nombre_encargado_secundario && (
                                            <EncargadoBlock
                                                title="Agencia de viajes"
                                                tipo={subgrupo.tipo_encargado_secundario}
                                                nombre={subgrupo.nombre_encargado_secundario}
                                                celular={subgrupo.celular_encargado_secundario}
                                                email={subgrupo.email_encargado_secundario}
                                                variant="amber"
                                            />
                                        )}
                                    </div>
                                </div>
                            )}

                            {subgrupo.observaciones && (
                                <div className="mt-3 pt-3 border-t border-gray-100">
                                    <InfoField label="Observaciones">
                                        <span className="text-gray-600">{subgrupo.observaciones}</span>
                                    </InfoField>
                                </div>
                            )}
                        </div>
                    </Card>

                    {participantesPendientes.length > 0 && (
                        <Card className="overflow-hidden">
                            <div className="px-3 py-3 sm:px-4">
                                <h3 className="text-sm font-semibold text-amber-800">
                                    Preinscritos pendientes de vinculación ({participantesPendientes.length})
                                </h3>
                                <p className="mt-1 text-xs text-gray-500">
                                    Ya ocupan cupo en este subgrupo. La asignación pasará a su inscripción cuando el padre los vincule.
                                </p>
                                <div className="mt-3 divide-y divide-gray-100 rounded-md border border-gray-200">
                                    {participantesPendientes.map((participante) => (
                                        <div key={participante.id} className="flex items-center justify-between gap-3 p-3">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-gray-900">{participante.nombres}</p>
                                                <p className="text-xs text-gray-500">
                                                    {formatDocumentType(participante.doc_tipo)} {participante.doc_numero}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => confirmUnassignParticipante(participante)}
                                                className="shrink-0 rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                                                title="Quitar del subgrupo"
                                                aria-label="Quitar del subgrupo"
                                            >
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </Card>
                    )}

                    {/* Alumnos inscritos */}
                    <Card className="overflow-hidden">
                        <div className="px-3 sm:px-4 py-3">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                                <h3 className="text-sm font-semibold text-gray-900">
                                    Alumnos inscritos <span className="text-gray-500 font-normal">({totalInscritos})</span>
                                </h3>
                                <form onSubmit={handleSearch} className="flex gap-2 w-full sm:w-auto">
                                    <TextInput
                                        type="text"
                                        placeholder="Buscar alumno o responsable..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className="w-full sm:w-56 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-red-500 focus:border-red-500"
                                    />
                                    <PrimaryButton type="submit" className="px-3 py-1.5 text-sm bg-red-600 hover:bg-red-700">
                                        Buscar
                                    </PrimaryButton>
                                    {search && (
                                        <SecondaryButton type="button" onClick={clearSearch} className="px-3 py-1.5 text-sm">
                                            Limpiar
                                        </SecondaryButton>
                                    )}
                                </form>
                            </div>

                            {/* Mobile */}
                            <div className="md:hidden">
                                {inscripciones.data?.length > 0 ? (
                                    <ul className="divide-y divide-gray-100 border border-gray-200 rounded-md">
                                        {inscripciones.data.map((inscripcion) => (
                                            <li key={inscripcion.id} className="p-2.5">
                                                <div className="flex items-start justify-between gap-2 mb-2">
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-gray-900">{inscripcion.hijo.nombres}</p>
                                                        <p className="text-xs text-gray-500">ID: {inscripcion.id}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => confirmUnassign(inscripcion)}
                                                        className="p-1 text-gray-500 hover:text-red-600 shrink-0"
                                                        title="Quitar del subgrupo"
                                                        aria-label="Quitar del subgrupo"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                    </button>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                                                    <div>
                                                        <span className="text-[10px] uppercase tracking-wide text-gray-400">Documento</span>
                                                        <p className="font-medium text-gray-900">
                                                            {formatDocumentType(inscripcion.hijo.doc_tipo)} {inscripcion.hijo.doc_numero}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] uppercase tracking-wide text-gray-400">Edad</span>
                                                        <p className="font-medium text-gray-900">{calculateAge(inscripcion.hijo.fecha_nacimiento)}</p>
                                                    </div>
                                                    <div className="col-span-2">
                                                        <span className="text-[10px] uppercase tracking-wide text-gray-400">Responsable</span>
                                                        <p className="font-medium text-gray-900">{inscripcion.user.name}</p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1 mb-2">
                                                    <PercentagePill label="Perfil" value={inscripcion.hijo?.porcentaje_perfil} colorClass="bg-blue-100 text-blue-800" />
                                                    <PercentagePill label="Salud" value={inscripcion.hijo?.salud_ficha?.porcentaje_salud} colorClass="bg-emerald-100 text-emerald-800" />
                                                    <PercentagePill label="Nutrición" value={inscripcion.hijo?.nutricion_ficha?.porcentaje_nutricion} colorClass="bg-amber-100 text-amber-800" />
                                                    <LuggageIcons
                                                        smallCount={inscripcion.hijo?.maletas_pequenas_count || 0}
                                                        cabinaKg={subgrupo.grupo?.kg_cabina}
                                                        bodegaKg={subgrupo.grupo?.kg_bodega}
                                                        largeCount={inscripcion.hijo?.maletas_grandes_count || 0}
                                                    />
                                                </div>

                                               
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="py-6 text-center text-sm text-gray-500">
                                        {search ? 'No se encontraron alumnos.' : 'No hay alumnos inscritos.'}
                                    </p>
                                )}
                            </div>

                            {/* Desktop */}
                            <div className="hidden md:block overflow-x-auto rounded-md border border-gray-200">
                                <table className="min-w-full text-sm">
                                    <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-3 py-2 text-left font-medium">Hijo</th>
                                            <th className="px-3 py-2 text-left font-medium">Documento</th>
                                            <th className="px-3 py-2 text-left font-medium">Edad</th>
                                            <th className="px-3 py-2 text-left font-medium">Responsable</th>
                                            <th className="px-3 py-2 text-left font-medium">Perfil</th>
                                            <th className="px-3 py-2 text-left font-medium">Maletas</th>
                                            <th className="px-3 py-2 text-center font-medium">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {inscripciones.data?.length > 0 ? (
                                            inscripciones.data.map((inscripcion) => (
                                                <tr key={inscripcion.id} className="hover:bg-gray-50/80">
                                                    <td className="px-3 py-2">
                                                        <div className="font-medium text-gray-900">{inscripcion.hijo.nombres}</div>
                                                        <div className="text-xs text-gray-500">ID: {inscripcion.id}</div>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="text-gray-900">{formatDocumentType(inscripcion.hijo.doc_tipo)}</div>
                                                        <div className="text-xs text-gray-500">{inscripcion.hijo.doc_numero}</div>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="text-gray-900">{calculateAge(inscripcion.hijo.fecha_nacimiento)}</div>
                                                        {inscripcion.hijo.fecha_nacimiento && (
                                                            <div className="text-xs text-gray-500">
                                                                {new Date(inscripcion.hijo.fecha_nacimiento).toLocaleDateString('es-CO')}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="text-gray-900">{inscripcion.user.name}</div>
                                                        {inscripcion.user.email && (
                                                            <div className="text-xs text-gray-500">{inscripcion.user.email}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="flex flex-wrap gap-1">
                                                            <PercentagePill label="Perfil" value={inscripcion.hijo?.porcentaje_perfil} colorClass="bg-blue-100 text-blue-800" />
                                                            <PercentagePill label="Salud" value={inscripcion.hijo?.salud_ficha?.porcentaje_salud} colorClass="bg-emerald-100 text-emerald-800" />
                                                            <PercentagePill label="Nutrición" value={inscripcion.hijo?.nutricion_ficha?.porcentaje_nutricion} colorClass="bg-amber-100 text-amber-800" />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <LuggageIcons
                                                            smallCount={inscripcion.hijo?.maletas_pequenas_count || 0}
                                                        cabinaKg={subgrupo.grupo?.kg_cabina}
                                                        bodegaKg={subgrupo.grupo?.kg_bodega}
                                                            largeCount={inscripcion.hijo?.maletas_grandes_count || 0}
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2">
                                                        <div className="flex items-center justify-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => confirmUnassign(inscripcion)}
                                                                className="p-1.5 text-gray-500 hover:text-red-600 rounded"
                                                                title="Quitar del subgrupo"
                                                                aria-label="Quitar del subgrupo"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                                </svg>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={7} className="px-3 py-8 text-center text-gray-500">
                                                    {search ? 'No se encontraron alumnos.' : 'No hay alumnos inscritos.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {inscripciones.links?.length > 3 && (
                                <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-gray-600">
                                    <span>
                                        {inscripciones.from}–{inscripciones.to} de {inscripciones.total}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                        {inscripciones.links.map((link, index) => {
                                            if (link.url === null) {
                                                return (
                                                    <span
                                                        key={index}
                                                        className="px-2 py-1 text-gray-400"
                                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                                    />
                                                );
                                            }

                                            return (
                                                <Link
                                                    key={index}
                                                    href={link.url}
                                                    className={`px-2 py-1 rounded border text-xs ${
                                                        link.active
                                                            ? 'bg-red-600 text-white border-red-600'
                                                            : 'bg-white text-gray-700 border-gray-300 hover:bg-red-50'
                                                    }`}
                                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </div>

            <ModalAssignInscripciones
                show={showAssignModal}
                onClose={() => setShowAssignModal(false)}
                subgrupo={subgrupo}
                inscripciones={inscripcionesDisponibles}
                participantes={participantesDisponibles}
            />
        </AuthenticatedLayout>
    );
}
