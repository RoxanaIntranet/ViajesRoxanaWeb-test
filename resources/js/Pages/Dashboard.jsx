import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage, useForm } from '@inertiajs/react';
import PrimaryButton from '@/Components/PrimaryButton';
import { useEffect } from 'react';

const CARD_THEMES = {
    red: {
        line: 'from-red-500 to-rose-500',
        icon: 'bg-red-50 text-red-600 ring-red-100',
        hover: 'group-hover:border-red-200 group-hover:bg-red-50/50',
        arrow: 'group-hover:bg-red-600 group-hover:text-white',
    },
    orange: {
        line: 'from-orange-500 to-amber-400',
        icon: 'bg-orange-50 text-orange-600 ring-orange-100',
        hover: 'group-hover:border-orange-200 group-hover:bg-orange-50/50',
        arrow: 'group-hover:bg-orange-500 group-hover:text-white',
    },
    emerald: {
        line: 'from-emerald-500 to-teal-400',
        icon: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
        hover: 'group-hover:border-emerald-200 group-hover:bg-emerald-50/50',
        arrow: 'group-hover:bg-emerald-600 group-hover:text-white',
    },
    blue: {
        line: 'from-blue-500 to-cyan-400',
        icon: 'bg-blue-50 text-blue-600 ring-blue-100',
        hover: 'group-hover:border-blue-200 group-hover:bg-blue-50/50',
        arrow: 'group-hover:bg-blue-600 group-hover:text-white',
    },
    violet: {
        line: 'from-violet-500 to-fuchsia-400',
        icon: 'bg-violet-50 text-violet-600 ring-violet-100',
        hover: 'group-hover:border-violet-200 group-hover:bg-violet-50/50',
        arrow: 'group-hover:bg-violet-600 group-hover:text-white',
    },
};

const StatCard = ({ title, value, icon, color = 'red' }) => {
    const theme = CARD_THEMES[color] ?? CARD_THEMES.red;

    return (
        <div className="group relative overflow-hidden rounded-2xl border border-white/80 bg-white/95 p-5 shadow-lg shadow-gray-900/5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.line}`} />
            <div className="flex items-center justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold text-gray-500">{title}</p>
                    <p className="mt-1 text-3xl font-black tracking-tight text-gray-950">{value}</p>
                </div>
                <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-110 ${theme.icon}`}>
                    <div className="h-6 w-6">{icon}</div>
                </div>
            </div>
        </div>
    );
};

const QuickActionCard = ({ title, description, href, icon, color = 'red' }) => {
    const theme = CARD_THEMES[color] ?? CARD_THEMES.red;

    return (
        <Link href={href} className="group block h-full">
            <div className={`relative h-full overflow-hidden rounded-2xl border border-gray-100 bg-white/90 p-5 shadow-md shadow-gray-900/5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${theme.hover}`}>
                <div className={`absolute inset-y-0 left-0 w-1 bg-gradient-to-b ${theme.line}`} />
                <div className="flex items-center gap-4">
                    <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-110 ${theme.icon}`}>
                        <div className="h-5 w-5">{icon}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-gray-900 transition-colors group-hover:text-gray-950">{title}</h3>
                        <p className="mt-1 text-sm leading-5 text-gray-500">{description}</p>
                    </div>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gray-50 text-gray-400 transition-all duration-300 group-hover:translate-x-0.5 ${theme.arrow}`}>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </span>
                </div>
            </div>
        </Link>
    );
};

export default function Dashboard() {
    const { auth } = usePage().props;
    const { data, setData, post, processing, errors, reset } = useForm({
        archivo_excel: null,
    });

    const submitImportacion = (e) => {
        e.preventDefault();
        post(route('importar.alumnos'), {
            onSuccess: () => {
                alert('¡Datos importados correctamente!');
                reset('archivo_excel');
            },
            onError: () => alert('Hubo un error. Revisa el formato del Excel.')
        });
    };
    useEffect(() => {
        // Si el usuario no es admin, redirigir a welcome
        if (!auth.user.is_admin) {
            window.location.href = '/';
        }
    }, [auth.user.is_admin]);
    
    // Si no es admin, no renderizar nada mientras se redirige
    if (!auth.user.is_admin) {
        return null;
    }
    
    return (
        <AuthenticatedLayout>
            <Head title="Dashboard" />

            <div className="py-7 sm:py-10">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    {/* Welcome Section */}
                    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8f252a] via-[#b9272d] to-[#d52e27] px-6 pb-16 pt-7 text-white shadow-xl shadow-red-900/15 sm:px-8 sm:pt-9 lg:px-10">
                        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/15 bg-white/10" />
                        <div className="absolute -bottom-24 right-1/3 h-48 w-48 rounded-full bg-rose-200/10 blur-2xl" />
                        <div className="relative flex items-center justify-between gap-8">
                            <div className="max-w-2xl">
                                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-red-50 backdrop-blur">
                                    <span className="h-2 w-2 rounded-full bg-rose-200 shadow-sm shadow-white/50" />
                                    Panel administrativo
                                </div>
                                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">¡Hola, {auth.user.name?.split(' ')[0] || 'Administrador'}!</h1>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-red-50/90 sm:text-base">Todo lo que necesitas para gestionar viajes, grupos y comunicaciones en un solo lugar.</p>
                            </div>
                            <div className="relative hidden h-32 w-32 shrink-0 place-items-center lg:grid">
                                <div className="absolute inset-0 rounded-full border border-white/20 bg-white/10 backdrop-blur-sm" />
                                <div className="absolute inset-3 rounded-full border border-dashed border-white/30" />
                                <svg className="relative h-14 w-14 -rotate-12 text-white drop-shadow-lg" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                </svg>
                            </div>
                        </div>
                    </section>

                    {/* Stats Grid */}
                    <div className="relative -mt-9 grid grid-cols-1 gap-4 px-3 sm:grid-cols-2 lg:grid-cols-4 lg:px-6">
                        <StatCard 
                            title="Paquetes Activos"
                            value="12"
                            color="red"
                            icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                        />
                        <StatCard 
                            title="Inscripciones"
                            value="48"
                            color="emerald"
                            icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" /></svg>}
                        />
                        <StatCard 
                            title="Grupos"
                            value="8"
                            color="blue"
                            icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
                        />
                        <StatCard 
                            title="Notificaciones"
                            value="3"
                            color="orange"
                            icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5-5-5h5v-5a1 1 0 011-1h2a1 1 0 011 1v5z" /></svg>}
                        />
                    </div>

                    {/* Quick Actions */}
                    <div className="mb-9 mt-10">
                        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">Centro de gestión</p>
                                <h2 className="mt-1 text-2xl font-black tracking-tight text-gray-950">Acciones rápidas</h2>
                                <p className="mt-1 text-sm text-gray-500">Accede directamente a las herramientas que más utilizas.</p>
                            </div>
                            <span className="self-start rounded-full border border-red-100 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 sm:self-auto">9 herramientas</span>
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            <QuickActionCard 
                                title="Inicio"
                                description="Volver a la página principal"
                                href="/"
                                color="red"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>}
                            />
                            <QuickActionCard 
                                title="Gestionar Paquetes"
                                description="Crear, editar y administrar paquetes de viaje"
                                href={route('paquetes.index')}
                                color="orange"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>}
                            />
                            <QuickActionCard 
                                title="Administrar Grupos"
                                description="Organizar y gestionar grupos de viajeros"
                                href={route('grupos.index')}
                                color="blue"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
                            />
                            <QuickActionCard 
                                title="Ver Inscripciones"
                                description="Revisar y gestionar inscripciones de usuarios"
                                href={route('inscripciones.index')}
                                color="emerald"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}
                            />
                            <QuickActionCard 
                                title="Seguimiento GPS"
                                description="Monitorear ubicación y trazabilidad"
                                href={route('geolocalizacion.index')}
                                color="red"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                            />
                            <QuickActionCard 
                                title="Gestionar Hijos"
                                description="Administrar información de menores"
                                href={route('hijos.index')}
                                color="violet"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>}
                            />
                            <QuickActionCard 
                                title="Notificaciones"
                                description="Centro de mensajes y alertas"
                                href={route('notificaciones.index')}
                                color="orange"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5-5-5h5v-5a1 1 0 011-1h2a1 1 0 011 1v5z" /></svg>}
                            />
                            <QuickActionCard
                                title="Modos NFC"
                                description="Automatizar avisos de entrada, salida y eventos al escanear"
                                href={route('nfc-modes.index')}
                                color="blue"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.5 8.5a5 5 0 017 7M5.6 5.6a9 9 0 0112.8 12.8M12 12h.01M12 12l6 6" /></svg>}
                            />
                            <QuickActionCard 
                                title="Envío Masivo"
                                description="Enviar mensajes masivos"
                                href={route('send-message.bulk')}
                                color="emerald"
                                icon={<svg fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>}
                            />
                        </div>
                    </div>

                    {/* Recent Activity */}
                    <div className="bg-white/80 backdrop-blur rounded-2xl p-6 shadow-lg border border-gray-100">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">Actividad Reciente</h2>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/80">
                                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                                    <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-gray-900">Nueva inscripción recibida</p>
                                    <p className="text-xs text-gray-500">Hace 2 horas</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/80">
                                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-gray-900">Paquete "Aventura en Cusco" actualizado</p>
                                    <p className="text-xs text-gray-500">Hace 4 horas</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/80">
                                <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                                    <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-gray-900">Nuevo grupo creado: "Exploradores Junior"</p>
                                    <p className="text-xs text-gray-500">Hace 1 día</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
