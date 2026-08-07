import { Link, Head, usePage, router } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import {
    BellIcon,
    MapPinIcon,
    ShieldCheckIcon,
    UserIcon,
    UserPlusIcon,
} from '@heroicons/react/24/outline';
import Dropdown from '@/Components/Dropdown';
import AppNavigation from '@/Components/AppNavigation';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';
import ModalCreateHijo from '@/Components/ModalCreateHijo';
import LocationModal from '@/Components/LocationModal';
import { Button } from '@/Components/ui';
import mapboxService from '@/services/mapboxService';
import { formatDateSafe } from '@/utils/dateUtils';

const ONBOARDING_FEATURES = [
    {
        icon: BellIcon,
        iconBg: 'bg-red-50',
        iconColor: 'text-brand',
        title: 'Notificaciones en tiempo real',
        description: 'Recibe avisos importantes sobre los viajes y actividades.',
    },
    {
        icon: ShieldCheckIcon,
        iconBg: 'bg-emerald-50',
        iconColor: 'text-emerald-600',
        title: 'Seguridad y confianza',
        description: 'Información médica, contactos de emergencia y más.',
    },
    {
        icon: MapPinIcon,
        iconBg: 'bg-orange-50',
        iconColor: 'text-orange-500',
        title: 'Seguimiento de viajes',
        description: 'Consulta itinerarios, ubicaciones y actividades programadas.',
    },
];

function FeatureHighlightCard({ icon: Icon, iconBg, iconColor, title, description }) {
    return (
        <div className="flex items-start gap-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)]">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
                <Icon className={`h-6 w-6 ${iconColor}`} />
            </div>
            <div className="space-y-1">
                <h3 className="font-bold text-gray-900">{title}</h3>
                <p className="text-sm leading-relaxed text-gray-500">{description}</p>
            </div>
        </div>
    );
}

function StartHereCard({ onClick }) {
    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)] sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-50">
                    <UserIcon className="h-7 w-7 text-brand" strokeWidth={1.5} />
                </div>
                <div className="flex-1 space-y-4">
                    <div className="space-y-1">
                        <h2 className="text-xl font-bold text-gray-900">Comienza Aquí</h2>
                        <p className="text-sm leading-relaxed text-gray-500">
                            Registra al estudiante para acceder a la información de su viaje.
                        </p>
                    </div>
                    <Button type="button" onClick={onClick} className="gap-2">
                        <UserPlusIcon className="h-5 w-5" />
                        Vincular Estudiante
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function Welcome({ auth, laravelVersion, phpVersion, user_with_children }) {
    const user = usePage().props.auth.user;
    const userWithChildren = user_with_children || user;
    const hijos = userWithChildren?.hijos ?? [];
    const needsChildRegistration = Boolean(user && !auth.user?.is_admin && hijos.length === 0);
    const canAddAnotherChild = Boolean(user && !auth.user?.is_admin && hijos.length > 0);
    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [showCreateHijoModal, setShowCreateHijoModal] = useState(false);
    const [selectedChild, setSelectedChild] = useState(null);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const firstName = user?.name?.split(' ')[0] || 'Usuario';
    
    // Estados para geolocalización del modal de ubicación
    const [currentAddress, setCurrentAddress] = useState('Obteniendo ubicación...');
    const [lastUpdate, setLastUpdate] = useState(null);
    const [lastLocation, setLastLocation] = useState(null);
    const [locationLoading, setLocationLoading] = useState(false);
    const [locationError, setLocationError] = useState(null);

    // Redirección a login si no está autenticado
    useEffect(() => {
        if (!user) {
            window.location.href = route('login');
        }
    }, [user]);

    // Inicializar hijo seleccionado
    useEffect(() => {
        if (userWithChildren?.hijos?.length > 0) {
            setSelectedChild(userWithChildren.hijos[0]);
        } else {
            setSelectedChild(null);
        }
    }, [userWithChildren]);

    // Tras registrarse, invitar a registrar al primer hijo (query ?registrar_hijo=1)
    useEffect(() => {
        if (!user || hijos.length > 0) {
            return;
        }
        const params = new URLSearchParams(window.location.search);
        if (params.get('registrar_hijo') === '1') {
            setShowCreateHijoModal(true);
            window.history.replaceState({}, '', '/');
        }
    }, [user, hijos.length]);

    // Inicializar grupo seleccionado cuando cambia el hijo
    useEffect(() => {
        if (selectedChild && selectedChild.inscripciones && selectedChild.inscripciones.length > 0) {
            setSelectedGroup(selectedChild.inscripciones[0].grupo);
        } else {
            setSelectedGroup(null);
        }
    }, [selectedChild]);

    // Cargar última ubicación del hijo seleccionado desde BD
    useEffect(() => {
        if (!user || !selectedChild?.id) {
            return;
        }

        const fetchLastLocation = async () => {
            setLocationLoading(true);
            setLocationError(null);

            try {
                const response = await fetch(`/hijo-location/${selectedChild.id}/last`, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    credentials: 'same-origin',
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();

                if (data.success && data.location) {
                    setLastLocation(data.location);
                    setLastUpdate(new Date(data.location.timestamp));

                    try {
                        const addressData = await mapboxService.reverseGeocode(
                            data.location.longitude,
                            data.location.latitude
                        );
                        setCurrentAddress(addressData.address);
                    } catch (geoError) {
                        console.error('Error en geocodificación inversa:', geoError);
                        setCurrentAddress('Dirección no disponible');
                    }
                } else {
                    setLocationError(data.message || 'No se encontró ubicación');
                    setCurrentAddress('Sin datos de ubicación');
                    setLastLocation(null);
                }
            } catch (error) {
                console.error('Error cargando ubicación del hijo:', error);
                setLocationError(error.message || 'Error al cargar ubicación');
                setCurrentAddress('Error al obtener ubicación');
                setLastLocation(null);
            } finally {
                setLocationLoading(false);
            }
        };

        fetchLastLocation();
    }, [user, selectedChild]);

    useEffect(() => {
        window.mapboxToken = 'pk.eyJ1IjoiZnJhbGNoIiwiYSI6ImNtZXJ0ZGk1bzBhcDcyaXBxOGpvY3F5bjcifQ.jBkOkpE1eJoYVs-g5BifWA';
    }, []);

    // Si no hay usuario, no renderizar nada mientras se redirige
    if (!user) {
        return null;
    }

    const ServiceCard = ({ icon, title, description, status, link, color = 'red', badge = null, onClick = null }) => {
        const iconStyles = {
            red: { bg: 'bg-red-50', text: 'text-brand' },
            orange: { bg: 'bg-orange-50', text: 'text-orange-500' },
            blue: { bg: 'bg-blue-50', text: 'text-blue-600' },
            green: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
            purple: { bg: 'bg-purple-50', text: 'text-purple-600' },
        };

        const style = iconStyles[color] || iconStyles.red;

        if (status === 'disabled') {
            return (
                <div className="relative rounded-2xl border border-gray-100 bg-gray-50 p-6 opacity-60">
                    <span className="absolute right-4 top-4 rounded-full bg-gray-400 px-2.5 py-0.5 text-xs font-semibold text-white">
                        Próximamente
                    </span>
                    <div className="flex flex-col items-center space-y-4 text-center">
                        <div className={`flex h-14 w-14 items-center justify-center rounded-full ${style.bg}`}>
                            {typeof icon === 'string' ? (
                                <img src={icon} alt={title} className="h-8 w-8 object-contain opacity-50" />
                            ) : (
                                icon
                            )}
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg font-bold text-gray-500">{title}</h2>
                            <p className="text-sm text-gray-400">{description}</p>
                        </div>
                    </div>
                </div>
            );
        }

        const content = (
            <div className="group relative flex h-full flex-col items-center space-y-4 rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-[0_4px_20px_rgba(0,0,0,0.06)] transition-shadow hover:shadow-[0_8px_30px_rgba(0,0,0,0.1)]">
                {badge && (
                    <span className="absolute right-4 top-4 rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">
                        {badge}
                    </span>
                )}
                <div className={`flex h-14 w-14 items-center justify-center rounded-full ${style.bg}`}>
                    {typeof icon === 'string' ? (
                        <img src={icon} alt={title} className="h-8 w-8 object-contain" />
                    ) : (
                        icon
                    )}
                </div>
                <div className="flex-1 space-y-1">
                    <h2 className="text-lg font-bold text-gray-900">{title}</h2>
                    <p className="text-sm leading-relaxed text-gray-500">{description}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
                    {title === 'Ubicación' ? 'Ver mapa' : 'Entrar'}
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                </span>
            </div>
        );

        if (link) {
            return (
                <Link href={link} className="relative block h-full">
                    {content}
                </Link>
            );
        }

        return (
            <button type="button" onClick={onClick} className="relative block h-full w-full text-left">
                {content}
            </button>
        );
    };

    return (
        <>
            <Head title="Bienvenido - Viajes Roxana" />

            <div className="flex min-h-screen flex-col bg-[#F8F9FA]">
                <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white shadow-sm">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="flex h-16 items-center justify-between">
                            <div className="flex items-center gap-6">
                                <Link href="/" className="flex items-center hover:opacity-80 transition-opacity">
                                    <img
                                        src="/imgs/logo-viajesroxana-min.png"
                                        alt="Viajes Roxana"
                                        className="h-10 w-auto"
                                    />
                                </Link>
                                {auth.user && auth.user.is_admin && <AppNavigation />}
                            </div>

                            <div className="hidden sm:flex sm:items-center sm:gap-3">
                                {auth.user ? (
                                    <Dropdown>
                                        <Dropdown.Trigger>
                                            <span className="inline-flex rounded-md">
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-brand-dark shadow-sm transition-all hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                                                >
                                                    <div className="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-100">
                                                        <UserIcon className="h-3.5 w-3.5 text-brand" />
                                                    </div>
                                                    {user?.name || 'Usuario'}
                                                    <svg className="-me-0.5 ms-2 h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </span>
                                        </Dropdown.Trigger>
                                        <Dropdown.Content>
                                            {canAddAnotherChild && (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowCreateHijoModal(true)}
                                                    className="block w-full px-4 py-2 text-start text-sm text-gray-700 transition hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                                                >
                                                    Vincular hijo
                                                </button>
                                            )}
                                            <Dropdown.Link href={route('profile.edit')}>Perfil</Dropdown.Link>
                                            <Dropdown.Link href={route('logout')} method="post" as="button">
                                                Cerrar sesión
                                            </Dropdown.Link>
                                        </Dropdown.Content>
                                    </Dropdown>
                                ) : (
                                    <div className="flex space-x-4">
                                        <Link href={route('login')} className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-brand">
                                            Iniciar Sesión
                                        </Link>
                                        <Link href={route('register')} className="rounded-input bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                                            Registrarse
                                        </Link>
                                    </div>
                                )}
                            </div>

                            <div className="-me-2 flex items-center sm:hidden">
                                <button
                                    onClick={() => setShowingNavigationDropdown((s) => !s)}
                                    className="inline-flex items-center justify-center rounded-md p-2 text-gray-600 hover:bg-gray-100 focus:outline-none"
                                >
                                    <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                                        <path className={!showingNavigationDropdown ? 'inline-flex' : 'hidden'} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                                        <path className={showingNavigationDropdown ? 'inline-flex' : 'hidden'} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className={(showingNavigationDropdown ? 'block' : 'hidden') + ' border-t border-gray-100 sm:hidden'}>
                        <div className="space-y-1 pb-3 pt-2">
                            {auth.user && (
                                <div className="px-4 pb-2 pt-2">
                                    <div className="text-base font-medium text-gray-900">{user?.name}</div>
                                    <div className="text-sm text-gray-500">{user?.email}</div>
                                    <div className="mt-3 space-y-1">
                                        {auth.user.is_admin && <AppNavigation variant="mobile" />}
                                        {canAddAnotherChild && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowingNavigationDropdown(false);
                                                    setShowCreateHijoModal(true);
                                                }}
                                                className="block w-full px-4 py-2 text-start text-sm text-gray-700 hover:bg-gray-100"
                                            >
                                                Vincular hijo
                                            </button>
                                        )}
                                        <ResponsiveNavLink href={route('profile.edit')}>Perfil</ResponsiveNavLink>
                                        <ResponsiveNavLink method="post" href={route('logout')} as="button">
                                            Cerrar sesión
                                        </ResponsiveNavLink>
                                    </div>
                                </div>
                            )}
                            {!auth.user && (
                                <div className="space-y-1 px-4 pt-2">
                                    <ResponsiveNavLink href={route('login')}>Iniciar Sesión</ResponsiveNavLink>
                                    <ResponsiveNavLink href={route('register')}>Registrarse</ResponsiveNavLink>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>

                <div className="relative flex-1 overflow-hidden">
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="absolute -left-20 top-20 h-72 w-72 rounded-full bg-red-100/40 blur-3xl" />
                        <div className="absolute -right-20 top-40 h-96 w-96 rounded-full bg-pink-100/50 blur-3xl" />
                        <div
                            className="absolute right-0 top-0 h-full w-1/3 opacity-20"
                            style={{
                                backgroundImage: 'radial-gradient(circle, #E53935 1px, transparent 1px)',
                                backgroundSize: '24px 24px',
                            }}
                        />
                    </div>

                    <main className="relative mx-auto max-w-7xl px-6 py-10 lg:py-14">
                        <section className="mb-10 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
                            <div className="space-y-4 text-center lg:text-left">
                                {userWithChildren?.hijos?.length > 1 && (
                                    <div className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm">
                                        <select
                                            value={selectedChild?.id || ''}
                                            onChange={(e) => {
                                                const child = userWithChildren.hijos.find((hijo) => hijo.id == e.target.value);
                                                setSelectedChild(child);
                                            }}
                                            className="cursor-pointer border-none bg-transparent font-medium text-gray-700 focus:outline-none"
                                        >
                                            {userWithChildren.hijos.map((hijo) => (
                                                <option key={hijo.id} value={hijo.id}>
                                                    {hijo.nombres}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <h1 className="text-4xl font-bold text-brand-dark lg:text-5xl">
                                    ¡Hola, {firstName}!
                                </h1>
                                <p className="text-lg text-gray-500">
                                    Bienvenid@ a la intranet de Viajes Roxana.
                                </p>

                                {!needsChildRegistration && selectedChild?.inscripciones?.length > 0 && (
                                    <div className="flex flex-wrap justify-center gap-3 pt-2 lg:justify-start">
                                        {selectedChild.inscripciones.length > 1 ? (
                                            <div className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm shadow-sm">
                                                <select
                                                    value={selectedGroup?.id || ''}
                                                    onChange={(e) => {
                                                        const group = selectedChild.inscripciones.find(
                                                            (insc) => insc.grupo.id == e.target.value
                                                        )?.grupo;
                                                        setSelectedGroup(group);
                                                    }}
                                                    className="cursor-pointer border-none bg-transparent font-medium text-gray-700 focus:outline-none"
                                                >
                                                    {selectedChild.inscripciones.map((inscripcion) => (
                                                        <option key={inscripcion.grupo.id} value={inscripcion.grupo.id}>
                                                            Grupo: {inscripcion.grupo.nombre}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ) : (
                                            <div className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-left text-sm shadow-sm">
                                                <p className="font-semibold text-brand">
                                                    Grupo: {selectedChild.inscripciones[0].grupo.nombre}
                                                </p>
                                                <p className="mt-1 text-gray-500">
                                                    Paquete: {selectedChild.inscripciones[0].grupo.paquete?.nombre}
                                                </p>
                                                <p className="text-gray-500">
                                                    {formatDateSafe(selectedChild.inscripciones[0].grupo.fecha_inicio)} – {formatDateSafe(selectedChild.inscripciones[0].grupo.fecha_fin)}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-center lg:justify-end">
                                <img
                                    src="/imgs/login-hero.jpg"
                                    alt="Familia preparándose para viajar"
                                    className="max-h-80 w-full max-w-md object-contain lg:max-h-96"
                                />
                            </div>
                        </section>

                        {needsChildRegistration ? (
                            <section className="space-y-8">
                                <StartHereCard onClick={() => setShowCreateHijoModal(true)} />
                                <div className="grid gap-6 md:grid-cols-3">
                                    {ONBOARDING_FEATURES.map((feature) => (
                                        <FeatureHighlightCard key={feature.title} {...feature} />
                                    ))}
                                </div>
                            </section>
                        ) : (
                            <section className="space-y-8">
                                <div className="text-center">
                                    <h2 className="text-2xl font-bold text-gray-900 lg:text-3xl">
                                        Viaje de <span className="text-brand">{selectedChild?.nombres}</span>
                                    </h2>
                                    <p className="mt-2 text-gray-500">
                                        Aquí encontrarás toda la información para acompañar su viaje.
                                    </p>
                                </div>

                                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                                    <ServiceCard
                                        icon="/imgs/perfilvr.png"
                                        title={selectedChild ? 'Perfil' : 'Perfil hijo'}
                                        description="Gestiona tus datos personales, ficha médica y nutricional de forma segura."
                                        link={selectedChild ? route('perfil.hijo', selectedChild.id) : undefined}
                                        color="red"
                                    />
                                    <ServiceCard
                                        icon={<MapPinIcon className="h-7 w-7 text-orange-500" />}
                                        title="Ubicación"
                                        description="Rastrea la ubicación de tu hijo durante el viaje con GPS de precisión."
                                        onClick={() => selectedChild && setShowLocationModal(true)}
                                        color="orange"
                                        badge="LIVE"
                                    />
                                    <ServiceCard
                                        icon="/imgs/avion.png"
                                        title="Mis Viajes"
                                        description="Consulta itinerarios, horarios, destinos y toda la información de tus viajes."
                                        color="blue"
                                        link="/mis-viajes"
                                        badge="Nuevo"
                                    />
                                    <ServiceCard
                                        icon="/imgs/maletavr.png"
                                        title="Equipaje"
                                        description="Registra y consulta el equipaje para tus próximos destinos de manera digital."
                                        color="green"
                                        link={selectedChild ? route('equipaje.index', { hijo: selectedChild.id }) : route('equipaje.index')}
                                    />
                                    <ServiceCard
                                        icon="/imgs/pagovr.png"
                                        title="Mis Pagos"
                                        description="Gestiona pagos, consulta estados, descarga comprobantes y facturas."
                                        color="purple"
                                        status="disabled"
                                    />
                                </div>
                            </section>
                        )}
                    </main>
                </div>

                <footer className="relative border-t border-gray-100 py-6 text-center text-xs text-gray-400">
                    Viajes Roxana Intranet – Versión 1.0.10 © {new Date().getFullYear()}
                </footer>

                <LocationModal
                    isOpen={showLocationModal}
                    onClose={() => setShowLocationModal(false)}
                    selectedChild={selectedChild}
                    lastLocation={lastLocation}
                    setLastLocation={setLastLocation}
                    currentAddress={currentAddress}
                    setCurrentAddress={setCurrentAddress}
                    lastUpdate={lastUpdate}
                    setLastUpdate={setLastUpdate}
                    locationLoading={locationLoading}
                    setLocationLoading={setLocationLoading}
                    locationError={locationError}
                    setLocationError={setLocationError}
                />

                <ModalCreateHijo
                    show={showCreateHijoModal}
                    onClose={() => setShowCreateHijoModal(false)}
                    onHijoCreated={() => {
                        router.reload({ only: ['user_with_children'] });
                    }}
                    currentUserId={user?.id ?? auth?.user?.id}
                />
            </div>
        </>
    );
}
