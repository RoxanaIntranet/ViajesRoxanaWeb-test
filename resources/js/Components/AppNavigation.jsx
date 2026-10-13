import Dropdown from '@/Components/Dropdown';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';
import { Link } from '@inertiajs/react';

const intranetMenu = [
    {
        label: 'Dashboard',
        routeName: 'dashboard',
        active: 'dashboard',
    },
    {
        label: 'Operación',
        active: ['paquetes.*', 'grupos.*', 'subgrupos.*', 'inscripciones.*', 'check-in.*'],
        items: [
            { label: 'Paquetes', routeName: 'paquetes.index', active: 'paquetes.*' },
            { label: 'Grupos', routeName: 'grupos.index', active: 'grupos.*' },
            { label: 'Subgrupos', routeName: 'subgrupos.index', active: 'subgrupos.*' },
            { label: 'Inscripciones', routeName: 'inscripciones.index', active: 'inscripciones.*' },
            { label: 'Asignar alumnos', routeName: 'check-in.index', active: 'check-in.*' },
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
        active: ['geolocalizacion.*', 'trazabilidad.*', 'mensajes-alumnos.*', 'send-message.*'],
        items: [
            { label: 'GPS', routeName: 'geolocalizacion.index', active: 'geolocalizacion.*' },
            { label: 'Trazabilidad', routeName: 'trazabilidad.index', active: 'trazabilidad.*' },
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
    return `inline-flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-200 ${
        isActive(active)
            ? 'text-white bg-red-500'
            : 'text-white/90 hover:text-white hover:bg-red-500/50'
    }`;
}

function dropdownLinkClass(active) {
    return `block px-4 py-2 text-sm transition-colors duration-150 ${
        isActive(active)
            ? 'bg-red-50 text-red-600 font-medium'
            : 'text-gray-700 hover:bg-red-50 hover:text-red-600'
    }`;
}

function MobileGroup({ group }) {
    return (
        <div className="pt-2">
            <div className="px-4 pb-1 text-xs font-semibold uppercase tracking-wide text-red-100">
                {group.label}
            </div>
            <div className="space-y-1">
                {group.items.map((item) => (
                    <ResponsiveNavLink
                        key={item.routeName}
                        href={route(item.routeName)}
                        className="text-white hover:bg-red-500"
                    >
                        {item.label}
                    </ResponsiveNavLink>
                ))}
            </div>
        </div>
    );
}

export default function AppNavigation({ variant = 'desktop' }) {
    if (variant === 'mobile') {
        return (
            <>
                {intranetMenu.map((menu) => (
                    menu.items ? (
                        <MobileGroup key={menu.label} group={menu} />
                    ) : (
                        <ResponsiveNavLink
                            key={menu.routeName}
                            href={route(menu.routeName)}
                            className="text-white hover:bg-red-500"
                        >
                            {menu.label}
                        </ResponsiveNavLink>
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
