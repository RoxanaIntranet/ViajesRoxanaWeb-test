import { hasLocationCoords } from './locationHelpers.js';

const RECENT_SIGNAL_MS = 30 * 60 * 1000;

function localDay(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}

export function locationWithinTrip(group, location) {
    if (!hasLocationCoords(location) || !location?.timestamp) return false;
    const start = localDay(group?.fecha_inicio);
    const end = localDay(group?.fecha_fin) ?? start;
    const sentAt = new Date(location.timestamp).getTime();
    return start !== null && end !== null && Number.isFinite(sentAt)
        && sentAt >= start && sentAt < end + 86_400_000;
}

export function monitoringStatus(group, location, now = new Date()) {
    const start = localDay(group?.fecha_inicio);
    const end = localDay(group?.fecha_fin) ?? start;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    if (start === null) return 'pending';
    if (today < start) return 'before';
    if (end !== null && today > end) return 'finished';

    const updateTime = location?.timestamp ? new Date(location.timestamp).getTime() : NaN;
    if (location?.status === 'offline' || !locationWithinTrip(group, location) || !Number.isFinite(updateTime)
        || now.getTime() - updateTime > RECENT_SIGNAL_MS) return 'no-signal';
    return 'active';
}

/** El reporte acumulado se habilita al iniciar el día posterior al primero del viaje. */
export function canExportDailyTracking(group, now = new Date()) {
    const start = localDay(group?.fecha_inicio);
    return start !== null && now.getTime() >= start + 86_400_000;
}
