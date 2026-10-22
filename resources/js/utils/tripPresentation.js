function dayValue(value) {
    if (!value) return null;
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const [, year, month, day] = match;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
}

export function tripHeading(group, today = new Date()) {
    const start = dayValue(group?.fecha_inicio);
    const end = dayValue(group?.fecha_fin) ?? start;
    if (start === null) return 'Viaje programado';
    const current = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    if (end !== null && current > end) return 'Viaje finalizado';
    if (current >= start) return 'Viaje en curso';
    return 'Próximo viaje';
}

export function tripDateRange(group) {
    const start = dayValue(group?.fecha_inicio);
    const end = dayValue(group?.fecha_fin);
    if (start === null) return 'Fechas por confirmar';
    const first = new Date(start);
    const last = new Date(end ?? start);
    const month = new Intl.DateTimeFormat('es-PE', { month: 'long' });
    const monthName = (date) => month.format(date).toLocaleLowerCase('es-PE');
    const startText = `${first.getDate()} de ${monthName(first)}`;
    if (end === null || end === start) return startText;
    if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
        return `${first.getDate()} al ${last.getDate()} de ${monthName(last)}`;
    }
    return `${startText} al ${last.getDate()} de ${monthName(last)}`;
}

export function relevantEnrollment(enrollments = [], today = new Date()) {
    const entries = enrollments.filter((entry) => entry?.grupo);
    if (!entries.length) return null;
    const current = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const active = entries.filter((entry) => {
        const start = dayValue(entry.grupo.fecha_inicio);
        const end = dayValue(entry.grupo.fecha_fin) ?? start;
        return start !== null && start <= current && end >= current;
    }).sort((a, b) => dayValue(a.grupo.fecha_inicio) - dayValue(b.grupo.fecha_inicio));
    if (active.length) return active[0];
    const future = entries.filter((entry) => {
        const start = dayValue(entry.grupo.fecha_inicio);
        return start !== null && start > current;
    }).sort((a, b) => dayValue(a.grupo.fecha_inicio) - dayValue(b.grupo.fecha_inicio));
    if (future.length) return future[0];
    return entries.sort((a, b) => (dayValue(b.grupo.fecha_fin) ?? dayValue(b.grupo.fecha_inicio) ?? 0)
        - (dayValue(a.grupo.fecha_fin) ?? dayValue(a.grupo.fecha_inicio) ?? 0))[0];
}

// On the trip card, the destination is already shown in the heading.
export function shortGroupLabel(name) {
    const label = String(name || '').trim();
    if (!label) return 'Grupo por asignar';
    const suffix = label.match(/(?:^|[-–—:]\s*)(Grupo\s+.+)$/iu);
    return suffix ? suffix[1].trim() : label;
}
