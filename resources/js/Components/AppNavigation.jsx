import Dropdown from '@/Components/Dropdown';
import { Link } from '@inertiajs/react';

const intranetMenu = [
    {
        label: 'Dashboard',
        routeName: 'dashboard',
        active: 'dashboard',
    },
    {
        label: 'Operación',
        active: ['paquetes.*', 'grupos.*', 'subgrupos.*', 'inscripciones.*', 'nfc-modes.*'],
        items: [
            { label: 'Paquetes', routeName: 'paquetes.index', active: 'paquetes.*' },
            { label: 'Grupos', routeName: 'grupos.index', active: 'grupos.*' },
            { label: 'Subgrupos', routeName: 'subgrupos.index', active: 'subgrupos.*' },
            { label: 'Inscripciones', routeName: 'inscripciones.index', active: 'inscripciones.*' },
            { label: 'Modos NFC', routeName: 'nfc-modes.index', active: 'nfc-modes.*' },
        ],
    },
    {
        label: 'Personas',
        active: ['hijos.*', 'users.*', 'Fichas-nfc.*'],
        items: [
            { label: 'Usuarios', routeName: 'users.index', active: 'users.*' },
            { label: 'Padres', routeName: 'hijos.index', active: 'hijos.index' },
            { label: 'Hijos', routeName: 'hijos.all', active: 'hijos.all' },
            { label: 'Fichas NFC', routeName: 'Fichas-nfc.index', active: 'Fichas-nfc.*' },
        ],
    },
    {
        label: 'Seguimiento',
        active: ['geolocalizacion.*', 'gps-rapido.*', 'gps-visor.*', 'trazabilidad.*', 'mensajes-alumnos.*', 'monitoreo.*', 'send-message.*', 'avisos-programados.*', 'autorizaciones.*'],
        items: [
            { label: 'GPS', routeName: 'geolocalizacion.index', active: 'geolocalizacion.*' },
            { label: 'GPS rápido', routeName: 'gps-rapido.index', active: 'gps-rapido.*' },
            { label: 'Visores GPS públicos', routeName: 'gps-visor.index', active: 'gps-visor.*' },
            { label: 'Monitoreo', routeName: 'monitoreo.index', active: 'monitoreo.*' },
            { label: 'Trazabilidad', routeName: 'trazabilidad.index', active: 'trazabilidad.*' },
            { label: 'Autorizaciones', routeName: 'autorizaciones.index', active: 'autorizaciones.*' },
            { label: 'Avisos programados', routeName: 'avisos-programados.index', active: 'avisos-programados.*' },
            { label: 'Mensajes a alumnos', routeName: 'mensajes-alumnos.index', active: 'mensajes-alumnos.*' },
            { label: 'Mensajería', routeName: 'send-message.bulk', active: 'send-message.*' },
        ],
    },
    {
        label: 'Pago Proveedor',
        routeName: 'pagos.index',
        active: 'pagos.*',
    },
];

function isActive(active) {
    const patterns = Array.isArray(active) ? active : [active];

    return patterns.some((pattern) => route().current(pattern));
}

function menuLinkClass(active) {
    return `inline-flex items-center rounded-xl border px-3 py-2 text-sm font-semibold transition-all duration-200 ${
        isActive(active)
            ? 'border-white/25 bg-white/20 text-white shadow-sm'
            : 'border-transparent text-white/90 hover:border-white/15 hover:bg-white/10 hover:text-white'
    }`;
}

function dropdownLinkClass(active) {
    return `block px-4 py-2 text-sm transition-colors duration-150 ${
        isActive(active)
            ? 'bg-red-50 text-red-600 font-medium'
            : 'text-gray-700 hover:bg-red-50 hover:text-red-600'
    }`;
}

function mobileLinkClass(active) {
    return `flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-red-200 ${
        isActive(active)
            ? 'bg-red-50 text-brand'
            : 'text-slate-700 hover:bg-rose-50 hover:text-brand'
    }`;
}

function MobileGroup({ group, onNavigate }) {
    return (
        <div className="pt-3 first:pt-0">
            <div className="px-4 pb-1.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                {group.label}
            </div>
            <div className="space-y-1">
                {group.items.map((item) => (
                    <Link
                        key={item.routeName}
                        href={route(item.routeName)}
                        onClick={onNavigate}
                        className={mobileLinkClass(item.active)}
                    >
                        {item.label}
                    </Link>
                ))}
            </div>
        </div>
    );
}

export default function AppNavigation({ variant = 'desktop', onNavigate }) {
    if (variant === 'mobile') {
        return (
            <>
                {intranetMenu.map((menu) => (
                    menu.items ? (
                        <MobileGroup key={menu.label} group={menu} onNavigate={onNavigate} />
                    ) : (
                        <Link
                            key={menu.routeName}
                            href={route(menu.routeName)}
                            onClick={onNavigate}
                            className={mobileLinkClass(menu.active)}
                        >
                            {menu.label}
                        </Link>
                    )
                ))}
            </>
        );
    }

    return (
        <div className="hidden md:flex ms-4 items-center gap-1">
            {intranetMenu.map((menu) => (
                menu.items ? (
                    <Dropdown key={menu.label}>
                        <Dropdown.Trigger>
                            <button type="button" className={menuLinkClass(menu.active)}>
                                {menu.label}
                                <svg className="w-3 h-3 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                        </Dropdown.Trigger>

                        <Dropdown.Content align="left" width="48" contentClasses="py-2 bg-white shadow-xl border border-gray-100 rounded-xl">
                            {menu.items.map((item) => (
                                <Link
                                    key={item.routeName}
                                    href={route(item.routeName)}
                                    className={dropdownLinkClass(item.active)}
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </Dropdown.Content>
                    </Dropdown>
                ) : (
                    <Link
                        key={menu.routeName}
                        href={route(menu.routeName)}
                        className={menuLinkClass(menu.active)}
                    >
                        {menu.label}
                    </Link>
                )
            ))}
        </div>
    );
}
