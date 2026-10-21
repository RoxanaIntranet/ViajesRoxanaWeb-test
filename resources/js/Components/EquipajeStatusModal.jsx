import { useEffect, useState } from 'react';
import { DialogTitle } from '@headlessui/react';
import { Briefcase, Clock, Download, X } from 'lucide-react';
import Modal from '@/Components/Modal';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import { readLastLocationResponse } from '@/utils/locationHelpers';
import { canExportDailyTracking, monitoringStatus, locationWithinTrip } from '@/utils/monitoringStatus';
import { relevantEnrollment } from '@/utils/tripPresentation';

export default function EquipajeStatusModal({ show, onClose, selectedChild }) {
    const [now, setNow] = useState(() => new Date());
    const [location, setLocation] = useState(null);
    const [controls, setControls] = useState([]);
    const [error, setError] = useState(false);
    useEffect(() => {
        if (!show || !selectedChild?.id) return undefined;
        const controller = new AbortController();
        setLocation(null);
        setControls([]);
        const refreshControls = async () => {
            try {
                const response = await fetch(`/hijo-location/${selectedChild.id}/checkpoints?visibility=luggage`, { credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: controller.signal });
                if (!response.ok) throw new Error();
                const points = await response.json();
                if (!controller.signal.aborted) { setControls(points.checkpoints || []); setError(false); }
            } catch (error) { if (error.name !== 'AbortError') setError(true); }
        };
        const refreshLocation = async () => {
            try {
                const gps = await fetch(`/hijo-location/${selectedChild.id}/last`, { credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: controller.signal }).then(readLastLocationResponse);
                if (!controller.signal.aborted) setLocation(gps.location);
            } catch { /* La ubicación no bloquea los controles. */ }
        };
        refreshControls();
        refreshLocation();
        const timer = window.setInterval(refreshControls, 5_000);
        const locationTimer = window.setInterval(refreshLocation, 30_000);
        return () => { controller.abort(); window.clearInterval(timer); window.clearInterval(locationTimer); };
    }, [show, selectedChild?.id]);
    useEffect(() => {
        if (!show) return undefined;
        setNow(new Date());
        const timer = window.setInterval(() => setNow(new Date()), 60_000);
        return () => window.clearInterval(timer);
    }, [show]);
    const group = relevantEnrollment(selectedChild?.inscripciones)?.grupo;
    const status = monitoringStatus(group, null, now);
    const title = { pending: 'Viaje por confirmar', before: 'Antes del viaje', 'no-signal': 'Viaje en curso', finished: 'Viaje finalizado' }[status];
    const bags = (selectedChild?.equipajes || []).filter((bag) => bag.tip_maleta === 'Maleta de 23 kg');
    const canExportTracking = canExportDailyTracking(group, now);
    return <Modal show={show} onClose={onClose} maxWidth="xl">
        <div className="bg-[#fff1f2] p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
                <DialogTitle className="text-lg font-bold text-gray-950">Seguimiento del equipaje</DialogTitle>
                <button type="button" onClick={onClose} aria-label="Cerrar seguimiento del equipaje" className="grid h-11 w-11 place-items-center rounded-xl text-brand hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><X size={22} /></button>
            </div>
            <section className="mt-4 rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <div className="flex items-start gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-brand"><Briefcase size={27} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-gray-950">Equipaje de {selectedChild?.nombres || 'el estudiante'}</h3>
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${bags.length ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-700'}`}><span className={`h-2 w-2 rounded-full ${bags.length ? 'bg-green-600' : 'bg-gray-400'}`} aria-hidden="true" />{bags.length ? 'Registrado' : 'Sin registrar'}</span>
                        </div>
                        <p className="mt-1 text-sm text-gray-600">{title}</p>
                    </div>
                </div>
                {locationWithinTrip(group, location) && <>
                    <div className="mt-5 h-60 overflow-hidden rounded-2xl border border-red-100 shadow-sm sm:h-72">
                        <ErrorBoundary><InteractiveMap latitude={location.latitude} longitude={location.longitude} zoom={15} height="100%" markers={[{ latitude: location.latitude, longitude: location.longitude, title: 'Ubicación del grupo', color: '#b4232a', icon: '📍' }]} showControls className="!h-full w-full" /></ErrorBoundary>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">Ubicación del grupo como referencia. La maleta no tiene GPS individual.</p>
                </>}
                {bags.length === 0 && <p className="mt-5 rounded-xl bg-gray-50 p-4 text-gray-700">No hay una maleta de bodega registrada. El seguimiento es solo para equipaje de bodega.</p>}
            </section>
            {bags.length > 0 && <section className="mt-3 rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3"><h3 className="text-base font-bold text-gray-950">Recorrido de mi maleta</h3><span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-800">{controls.length} controles</span></div>
                <p role="status" className="mt-3 text-sm text-gray-600">{error ? 'No se pudo consultar el seguimiento.' : !controls.length ? 'Todavía no hay puntos de control registrados.' : ''}</p>
                <ol className="mt-5">{controls.map((item, index) => <li key={`${index}-${item.description}`} className="relative flex gap-3 pb-6 last:pb-0">
                    {index < controls.length - 1 && <span className="absolute bottom-0 left-[15px] top-8 w-0.5 bg-red-100" aria-hidden="true" />}
                    <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-50 text-brand" aria-hidden="true"><Clock size={17} /></span>
                    <div className="min-w-0 flex-1"><p className="break-words text-base font-medium text-gray-800">{item.description}</p><span className="mt-1 inline-block text-sm font-semibold text-brand">{item.timestamp ? new Date(item.timestamp).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : 'Pendiente de escaneo'}</span></div>
                </li>)}</ol>
                {canExportTracking ? <a href={route('equipaje.seguimiento-pdf', { hijo: selectedChild.id })} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={20} aria-hidden="true" />Exportar seguimiento a PDF</a>
                    : <p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">El reporte estará disponible al terminar el primer día del viaje. Después se actualiza con el recorrido acumulado de cada día y queda disponible al finalizar el viaje.</p>}
            </section>}
        </div>
    </Modal>;
}
