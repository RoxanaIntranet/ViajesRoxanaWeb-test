import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CalendarDays, Download, FileText } from 'lucide-react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { tripDateRange } from '@/utils/tripPresentation';
import './misViajes.css';

function relevantTrip(viajes) {
    return viajes.find((trip) => trip.status === 'en_curso')
        || viajes.find((trip) => trip.status === 'proximo')
        || [...viajes].reverse().find((trip) => trip.status === 'finalizado')
        || viajes[0];
}

function formatDay(value) {
    if (!value) return '';
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
    return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' }).toLocaleLowerCase('es-PE');
}

function safeDownloadUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
        const url = new URL(value, window.location.origin);
        return ['http:', 'https:'].includes(url.protocol) ? value : null;
    } catch {
        return null;
    }
}

export default function MisViajes({ auth, viajes = [], estudiante = null }) {
    const lista = Array.isArray(viajes) ? viajes.filter(Boolean) : [];
    const [selectedId, setSelectedId] = useState(() => relevantTrip(lista)?.id ?? '');
    const trip = lista.find((item) => String(item.id) === String(selectedId)) || relevantTrip(lista);
    const itinerary = Array.isArray(trip?.itinerario) ? trip.itinerario.filter(Boolean) : [];
    const documents = Array.isArray(trip?.documentos_links)
        ? trip.documentos_links.filter((item) => item && safeDownloadUrl(item.download_url))
        : [];
    const notices = Array.isArray(trip?.avisos) ? trip.avisos.filter(Boolean) : [];
    const studentName = estudiante?.nombres || 'Estudiante';
    const backHref = `/?tab=servicios${estudiante?.id ? `&hijo=${estudiante.id}` : ''}`;

    return (
        <AuthenticatedLayout user={auth.user}>
            <Head title="Itinerario y documentos" />
            <main className="trip-details">
                <div className="trip-details-inner">
                    <header className="trip-details-header">
                        <div className="trip-details-header-copy">
                            <p className="trip-details-eyebrow">SERVICIOS · {studentName}</p>
                            <h1>Itinerario y documentos</h1>
                            {trip && <p>{trip.paquete?.destino || trip.paquete?.nombre || 'Destino por confirmar'} · {tripDateRange(trip)}</p>}
                        </div>
                        <Link href={backHref} replace className="trip-details-back"><ArrowLeft size={20} aria-hidden="true" /> Volver al inicio</Link>
                    </header>

                    {lista.length > 1 && (
                        <div className="trip-details-choice">
                            <label htmlFor="trip-details-select">Viaje</label>
                            <select id="trip-details-select" value={trip?.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>
                                {lista.map((item) => <option key={item.id} value={item.id}>{item.paquete?.destino || item.paquete?.nombre || item.nombre} · {tripDateRange(item)}</option>)}
                            </select>
                        </div>
                    )}

                    <section className="trip-details-card" aria-labelledby="trip-itinerary-title">
                        <CalendarDays size={27} aria-hidden="true" />
                        <h2 id="trip-itinerary-title">Itinerario</h2>
                        {itinerary.length > 0 ? (
                            <ol className="trip-details-list">
                                {itinerary.map((item, index) => <li key={item.id ?? index}>
                                    <strong>{[formatDay(item.fecha), item.hora].filter(Boolean).join(' · ')}</strong>
                                    <p>{item.mensaje || item.titulo || 'Actividad programada'}</p>
                                </li>)}
                            </ol>
                        ) : <p>El itinerario todavía no está disponible.</p>}
                    </section>

                    <section className="trip-details-card" aria-labelledby="trip-documents-title">
                        <FileText size={27} aria-hidden="true" />
                        <h2 id="trip-documents-title">Documentos y avisos</h2>
                        {documents.length || notices.length ? (
                            <div className="trip-details-publications">
                                {documents.map((doc, index) => <a key={doc.id ?? `doc-${index}`} href={safeDownloadUrl(doc.download_url)} className="trip-details-download" download>
                                    <span><strong>{doc.titulo || `Documento ${index + 1}`}</strong>{doc.descripcion && <small>{doc.descripcion}</small>}</span>
                                    <Download size={19} aria-hidden="true" />
                                </a>)}
                                {notices.map((notice, index) => <div key={notice.id ?? `notice-${index}`} className="trip-details-notice">
                                    <strong>{notice.titulo || 'Aviso del viaje'}</strong>
                                    <p>{notice.mensaje}</p>
                                </div>)}
                            </div>
                        ) : <p>Los documentos, reglamento, guía de ropa y comunicados aparecerán aquí cuando se publiquen.</p>}
                    </section>
                </div>
            </main>
        </AuthenticatedLayout>
    );
}
