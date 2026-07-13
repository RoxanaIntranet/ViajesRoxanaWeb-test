import Dropdown from '@/Components/Dropdown';
import { Link, usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';

function estadoBadgeClass(estado) {
    if (estado === 'pendiente') {
        return 'bg-amber-100 text-amber-800';
    }

    if (estado === 'enviado') {
        return 'bg-green-100 text-green-800';
    }

    return 'bg-red-100 text-red-800';
}

function estadoLabel(estado) {
    if (estado === 'pendiente') return 'Pendiente';
    if (estado === 'enviado') return 'Enviado';
    if (estado === 'fallo' || estado === 'fallido') return 'Fallido';

    return estado;
}

export default function NotificationDropdown() {
    const { notificaciones = { items: [], pendientes: 0 } } = usePage().props;
    const { items, pendientes } = notificaciones;

    return (
        <Dropdown>
            <Dropdown.Trigger>
                <button
                    type="button"
                    className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-white text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                    aria-label="Notificaciones"
                >
                    <Bell className="h-5 w-5" strokeWidth={1.75} />
                    {pendientes > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                            {pendientes > 9 ? '9+' : pendientes}
                        </span>
                    )}
                </button>
            </Dropdown.Trigger>

            <Dropdown.Content
                align="right"
                width="80"
                contentClasses="py-2 bg-white shadow-xl border border-gray-100 rounded-xl"
            >
                <div className="border-b border-gray-100 px-4 py-3">
                    <p className="text-sm font-semibold text-gray-900">Notificaciones</p>
                    {pendientes > 0 && (
                        <p className="mt-0.5 text-xs text-gray-500">
                            {pendientes} pendiente{pendientes === 1 ? '' : 's'}
                        </p>
                    )}
                </div>

                {items.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-gray-500">
                        No hay notificaciones
                    </div>
                ) : (
                    <div className="max-h-80 overflow-y-auto">
                        {items.map((notificacion) => (
                            <div
                                key={notificacion.id}
                                className="border-b border-gray-50 px-4 py-3 last:border-b-0 hover:bg-red-50/50"
                            >
                                <div className="mb-1 flex items-start justify-between gap-2">
                                    <p className="text-xs font-medium text-gray-900">
                                        {notificacion.hijo_nombre || 'Participante'}
                                    </p>
                                    <span
                                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${estadoBadgeClass(notificacion.estado)}`}
                                    >
                                        {estadoLabel(notificacion.estado)}
                                    </span>
                                </div>
                                <p className="line-clamp-2 text-xs text-gray-600">{notificacion.mensaje}</p>
                                <p className="mt-1 text-[10px] text-gray-400">{notificacion.created_at}</p>
                            </div>
                        ))}
                    </div>
                )}

                <div className="border-t border-gray-100 px-4 py-2">
                    <Link
                        href={route('notificaciones.index')}
                        className="block rounded-lg px-2 py-2 text-center text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                        Ver todas
                    </Link>
                </div>
            </Dropdown.Content>
        </Dropdown>
    );
}
