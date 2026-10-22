import { useEffect, useState } from 'react';

export default function GpsDeviceSelect({ value, onChange, error }) {
    const [devices, setDevices] = useState([]);
    const [message, setMessage] = useState('Consultando dispositivos…');
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        fetch(route('gps.devices'), { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message); return data; })
            .then(data => { setDevices(data.devices); setMessage(data.devices.length ? '' : 'No hay dispositivos disponibles.'); })
            .catch(error => { if (error.name !== 'AbortError') setMessage('No se pudo consultar el GPS. Revisa la configuración o vuelve a intentar.'); });
        return () => controller.abort();
    }, [attempt]);
    return <div className="sm:col-span-2">
        <label htmlFor="gps_device_id" className="block text-sm font-medium text-gray-700">GPS del grupo</label>
        <select id="gps_device_id" value={value ?? ''} onChange={event => onChange(event.target.value)} className="mt-1 w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500">
            <option value="">Sin GPS asignado</option>
            {value && !devices.some(device => String(device.id) === String(value)) && <option value={value}>GPS asignado #{value} (sin información disponible)</option>}
            {devices.map(device => <option key={device.id} value={device.id}>{device.name || `GPS #${device.id}`} {device.status ? `· ${device.status}` : ''}</option>)}
        </select>
        {message && <p role="status" className="mt-1 text-sm text-gray-600">{message} <button type="button" className="underline" onClick={() => setAttempt(attempt + 1)}>Reintentar</button></p>}
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>;
}
