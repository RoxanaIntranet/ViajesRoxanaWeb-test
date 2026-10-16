import React, { useId, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import './misViajes.css';
import {
    ArrowLeftIcon,
    ArrowDownTrayIcon,
    BellIcon,
    CalendarDaysIcon,
    CheckIcon,
    ChevronDownIcon,
    DocumentTextIcon,
    InformationCircleIcon,
    MapPinIcon,
    UsersIcon,
} from '@heroicons/react/24/outline';

/*
 * Mantiene los campos de tu componente original.
 *
 * Campos OPCIONALES por viaje:
 *
 * itinerario: [
 *   {
 *     id: 1,
 *     fecha: '2026-11-20',
 *     hora: '08:00',
 *     titulo: 'Salida del colegio',
 *     descripcion: 'Presentarse 30 minutos antes.',
 *     lugar: 'Puerta principal',
 *   },
 * ],
 *
 * avisos: [
 *   {
 *     id: 1,
 *     fecha: '2026-11-19',
 *     titulo: 'Recordatorio para la salida',
 *     mensaje: 'Llevar el documento de identidad.',
 *     importante: true,
 *   },
 * ],
 *
 * documentos_links conserva su estructura:
 * { id, titulo, descripcion, download_url }
 */

const ESTADOS = {
    en_curso: { label: 'En curso', className: 'current', order: 0 },
    proximo: { label: 'Próximo', className: 'upcoming', order: 1 },
    finalizado: { label: 'Finalizado', className: 'finished', order: 2 },
};

const FILTROS = [
    { id: 'todos', label: 'Todos' },
    { id: 'en_curso', label: 'En curso' },
    { id: 'proximo', label: 'Próximos' },
    { id: 'finalizado', label: 'Finalizados' },
];

function formatDate(value) {
    if (!value) return 'Por confirmar';

    // Evita que una fecha sin hora retroceda un día por la zona horaria.
    const dateOnly =
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(value);

    const date = new Date(dateOnly ? `${value}T12:00:00` : value);

    if (Number.isNaN(date.getTime())) return 'Por confirmar';

    return date.toLocaleDateString('es-PE', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;

    try {
        const parsed = new URL(value, 'https://relative.local');
        return ['http:', 'https:'].includes(parsed.protocol)
            ? value
            : null;
    } catch {
        return null;
    }
}

function EmptySection({ children }) {
    return (
        <div className="iv-empty-section">
            <InformationCircleIcon aria-hidden="true" />
            <p>{children}</p>
        </div>
    );
}

function Itinerario({ items }) {
    if (!items.length) {
        return (
            <EmptySection>
                El itinerario aún no está publicado. Podrás consultar aquí
                las actividades y los horarios cuando estén disponibles.
            </EmptySection>
        );
    }

    return (
        <ol className="iv-timeline">
            {items.map((item, index) => (
                <li key={item.id ?? index} className="iv-timeline-item">
                    <span className="iv-step" aria-hidden="true">
                        {index + 1}
                    </span>

                    <div className="iv-timeline-content">
                        <div className="iv-event-date">
                            {item.fecha && <span>{formatDate(item.fecha)}</span>}
                            {item.hora && (
                                <span className="iv-time">{item.hora}</span>
                            )}
                        </div>

                        <h4>{item.titulo || 'Actividad programada'}</h4>

                        {item.descripcion && (
                            <p className="iv-preserve">{item.descripcion}</p>
                        )}

                        {item.lugar && (
                            <p className="iv-location">
                                <MapPinIcon aria-hidden="true" />
                                {item.lugar}
                            </p>
                        )}
                    </div>
                </li>
            ))}
        </ol>
    );
}

function Documentos({ items }) {
    if (!items.length) {
        return (
            <EmptySection>
                Todavía no hay documentos disponibles. Los archivos del
                viaje aparecerán aquí cuando la agencia los publique.
            </EmptySection>
        );
    }

    return (
        <>
            <ul className="iv-documents">
                {items.map((doc, index) => (
                    <li key={doc.id ?? index} className="iv-document">
                        <span className="iv-document-icon">
                            <DocumentTextIcon aria-hidden="true" />
                        </span>

                        <div className="iv-document-copy">
                            <h4>{doc.titulo || `Documento ${index + 1}`}</h4>
                            {doc.descripcion && <p>{doc.descripcion}</p>}
                        </div>

                        <a
                            href={safeUrl(doc.download_url)}
                            download
                            className="iv-download"
                            aria-label={`Descargar ${
                                doc.titulo || `documento ${index + 1}`
                            }`}
                        >
                            <ArrowDownTrayIcon aria-hidden="true" />
                            Descargar
                        </a>
                    </li>
                ))}
            </ul>

            <p className="iv-download-note">
                <InformationCircleIcon aria-hidden="true" />
                Guarda los documentos para consultarlos sin conexión.
            </p>
        </>
    );
}

function Avisos({ items }) {
    if (!items.length) {
        return (
            <EmptySection>
                No hay avisos publicados para este viaje. Cuando la agencia
                comparta un comunicado, podrás leerlo aquí.
            </EmptySection>
        );
    }

    return (
        <ul className="iv-notices">
            {items.map((aviso, index) => (
                <li
                    key={aviso.id ?? index}
                    className={`iv-notice ${
                        aviso.importante ? 'iv-notice-important' : ''
                    }`}
                >
                    <div className="iv-notice-meta">
                        {aviso.importante && (
                            <span className="iv-important-label">
                                <BellIcon aria-hidden="true" />
                                Importante
                            </span>
                        )}
                        {aviso.fecha && <span>{formatDate(aviso.fecha)}</span>}
                    </div>

                    <h4>{aviso.titulo || 'Aviso del viaje'}</h4>
                    {aviso.mensaje && (
                        <p className="iv-preserve">{aviso.mensaje}</p>
                    )}
                </li>
            ))}
        </ul>
    );
}

function TripCard({ trip }) {
    const uid = useId();
    const [section, setSection] = useState('itinerario');

    const paquete = trip.paquete || {};
    const estado = ESTADOS[trip.status] || {
        label: 'Por confirmar',
        className: 'finished',
    };

    const documentos = Array.isArray(trip.documentos_links)
        ? trip.documentos_links.filter(
              (doc) => doc && safeUrl(doc.download_url)
          )
        : [];

    const itinerario = Array.isArray(trip.itinerario)
        ? trip.itinerario.filter(Boolean)
        : [];

    const avisos = Array.isArray(trip.avisos)
        ? trip.avisos.filter(Boolean)
        : [];

    const sections = [
        {
            id: 'itinerario',
            label: 'Itinerario',
            description: 'Actividades y horarios',
            Icon: CalendarDaysIcon,
        },
        {
            id: 'documentos',
            label: 'Documentos',
            description: 'Archivos para descargar',
            Icon: DocumentTextIcon,
            count: documentos.length,
        },
        {
            id: 'avisos',
            label: 'Avisos',
            description: 'Comunicados de la agencia',
            Icon: BellIcon,
            count: avisos.length,
        },
    ];

    const selected = sections.find((item) => item.id === section);

    return (
        <article className="iv-trip" aria-labelledby={`${uid}-title`}>
            <header className="iv-trip-header">
                <div className="iv-trip-heading">
                    <span className={`iv-status ${estado.className}`}>
                        <span aria-hidden="true" />
                        {estado.label}
                    </span>

                    <h2 id={`${uid}-title`}>
                        {paquete.nombre || paquete.destino || 'Viaje escolar'}
                    </h2>

                    {paquete.destino && (
                        <p className="iv-destination">
                            <MapPinIcon aria-hidden="true" />
                            {paquete.destino}
                        </p>
                    )}
                </div>

                <div className="iv-group">
                    <UsersIcon aria-hidden="true" />
                    <div>
                        <span>Grupo de viaje</span>
                        <strong>{trip.nombre || 'Por confirmar'}</strong>
                    </div>
                </div>
            </header>

            <div className="iv-dates">
                <div className="iv-date">
                    <CalendarDaysIcon aria-hidden="true" />
                    <div>
                        <span>Fecha de salida</span>
                        <strong>{formatDate(trip.fecha_inicio)}</strong>
                    </div>
                </div>

                <div className="iv-date">
                    <CalendarDaysIcon aria-hidden="true" />
                    <div>
                        <span>Fecha de regreso</span>
                        <strong>{formatDate(trip.fecha_fin)}</strong>
                    </div>
                </div>
            </div>

            {paquete.descripcion && (
                <p className="iv-trip-description">{paquete.descripcion}</p>
            )}

            <div className="iv-trip-body">
                <div
                    className="iv-sections"
                    role="group"
                    aria-label="Consultar información del viaje"
                >
                    {sections.map(({ id, label, description, Icon, count }) => {
                        const active = section === id;

                        return (
                            <button
                                key={id}
                                type="button"
                                className={`iv-section-button ${
                                    active ? 'is-active' : ''
                                }`}
                                aria-pressed={active}
                                aria-controls={`${uid}-content`}
                                onClick={() => setSection(id)}
                            >
                                <span className="iv-section-icon">
                                    <Icon aria-hidden="true" />
                                </span>

                                <span className="iv-section-copy">
                                    <span className="iv-section-label">
                                        {label}
                                        {count > 0 && (
                                            <span className="iv-count">
                                                {count}
                                            </span>
                                        )}
                                    </span>
                                    <span className="iv-section-description">
                                        {description}
                                    </span>
                                </span>

                                {active ? (
                                    <CheckIcon
                                        className="iv-section-indicator"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <ChevronDownIcon
                                        className="iv-section-indicator"
                                        aria-hidden="true"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>

                <section
                    id={`${uid}-content`}
                    className="iv-content"
                    aria-labelledby={`${uid}-section-title`}
                >
                    <div className="iv-content-heading">
                        <h3
                            id={`${uid}-section-title`}
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            {selected.label}
                        </h3>

                        <p>
                            {section === 'itinerario' &&
                                'Consulta las actividades previstas para el viaje.'}
                            {section === 'documentos' &&
                                'Descarga el archivo que necesites consultar.'}
                            {section === 'avisos' &&
                                'Revisa la información compartida por la agencia.'}
                        </p>
                    </div>

                    {section === 'itinerario' && (
                        <Itinerario items={itinerario} />
                    )}
                    {section === 'documentos' && (
                        <Documentos items={documentos} />
                    )}
                    {section === 'avisos' && <Avisos items={avisos} />}
                </section>
            </div>
        </article>
    );
}

export default function MisViajes({ auth, viajes = [] }) {
    const [filtroActivo, setFiltroActivo] = useState('todos');
    const lista = Array.isArray(viajes) ? viajes.filter(Boolean) : [];

    // Se copia el array para no modificar las props recibidas de Inertia.
    const viajesFiltrados = [...lista]
        .filter(
            (trip) =>
                filtroActivo === 'todos' || trip.status === filtroActivo
        )
        .sort(
            (a, b) =>
                (ESTADOS[a.status]?.order ?? 3) -
                (ESTADOS[b.status]?.order ?? 3)
        );

    return (
        <AuthenticatedLayout user={auth.user}>
            <Head title="Información del viaje" />

            <div className="iv-page">
                <div className="iv-container">
                    <Link href="/" className="iv-back">
                        <ArrowLeftIcon aria-hidden="true" />
                        Volver al inicio
                    </Link>

                    <header className="iv-page-header">
                        <span className="iv-eyebrow">PARA LAS FAMILIAS</span>
                        <h1>Información del viaje</h1>
                        <p>
                            Consulta el itinerario, los documentos y los avisos
                            del viaje de tu hijo.
                        </p>
                    </header>

                    <aside className="iv-guidance" aria-label="Ayuda">
                        <InformationCircleIcon aria-hidden="true" />
                        <p>
                            Para consultar dónde está tu hijo, entra a{' '}
                            <strong>Ubicación</strong> desde el inicio.
                        </p>
                    </aside>

                    {lista.length > 0 && (
                        <div className="iv-filter-bar">
                            <div
                                className="iv-filters"
                                role="group"
                                aria-label="Filtrar viajes por estado"
                            >
                                {FILTROS.map((filtro) => (
                                    <button
                                        key={filtro.id}
                                        type="button"
                                        aria-pressed={filtroActivo === filtro.id}
                                        className={
                                            filtroActivo === filtro.id
                                                ? 'is-active'
                                                : ''
                                        }
                                        onClick={() =>
                                            setFiltroActivo(filtro.id)
                                        }
                                    >
                                        {filtro.label}
                                    </button>
                                ))}
                            </div>

                            <p
                                className="iv-result-count"
                                role="status"
                                aria-atomic="true"
                            >
                                {viajesFiltrados.length}{' '}
                                {viajesFiltrados.length === 1
                                    ? 'viaje'
                                    : 'viajes'}
                            </p>
                        </div>
                    )}

                    {viajesFiltrados.length > 0 ? (
                        <div className="iv-trip-list">
                            {viajesFiltrados.map((trip, index) => (
                                <TripCard
                                    key={trip.id ?? index}
                                    trip={trip}
                                />
                            ))}
                        </div>
                    ) : (
                        <section className="iv-empty">
                            <span className="iv-empty-icon">
                                <CalendarDaysIcon aria-hidden="true" />
                            </span>

                            <h2>
                                {lista.length === 0
                                    ? 'Aún no tienes un viaje asignado'
                                    : 'No hay viajes en esta categoría'}
                            </h2>

                            <p>
                                {lista.length === 0
                                    ? 'Cuando la agencia registre el viaje de tu hijo, encontrarás aquí toda la información.'
                                    : 'Selecciona otra categoría o consulta todos tus viajes.'}
                            </p>

                            {lista.length === 0 ? (
                                <p className="iv-empty-help">
                                    Si ya realizaste la inscripción, comunícate
                                    con la agencia para consultar la asignación.
                                </p>
                            ) : (
                                <button
                                    type="button"
                                    className="iv-primary"
                                    onClick={() => setFiltroActivo('todos')}
                                >
                                    Ver todos los viajes
                                </button>
                            )}
                        </section>
                    )}

                    <footer className="iv-footer">
                        <InformationCircleIcon aria-hidden="true" />
                        <p>
                            Si tienes alguna duda sobre esta información,
                            comunícate con la agencia.
                        </p>
                    </footer>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
