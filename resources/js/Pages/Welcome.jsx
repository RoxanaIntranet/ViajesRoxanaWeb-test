import { Link, Head, usePage, router } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import { Bell, ShieldCheck, MapPin, User, UserPlus, Briefcase, Users, Calendar, ChevronDown, Plus, UserRoundCheck, Navigation } from 'lucide-react';
import { Button } from '@/Components/ui';
import Dropdown from '@/Components/Dropdown';
import AppNavigation from '@/Components/AppNavigation';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';
import ModalCreateHijo from '@/Components/ModalCreateHijo';
import SimpleMap from '@/Components/SimpleMap';
import LocationModal from '@/Components/LocationModal';
import { useGeolocation } from '@/hooks/useGeolocation';
import mapboxService from '@/services/mapboxService';
import { formatDateSafe, formatDateRange } from '@/utils/dateUtils';
import { showToast } from '@/utils/swal';
import { TIPO_VIAJE_FULL_DAY } from '@/utils/tipoViaje';
import { UsersIcon } from '@heroicons/react/24/outline';

// Beneficios informativos del empty state (padre sin hijos). No son acciones: anticipan lo que se habilita al vincular.
const EMPTY_STATE_BENEFITS = [
    {
        title: 'Notificaciones en tiempo real',
        description: 'Recibe avisos importantes sobre los viajes y actividades.',
        icon: Bell,
        iconBg: 'bg-red-50',
        iconColor: 'text-brand',
    },
    {
        title: 'Seguridad y confianza',
        description: 'Información médica, contactos de emergencia y más.',
        icon: ShieldCheck,
        iconBg: 'bg-emerald-50',
        iconColor: 'text-emerald-600',
    },
    {
        title: 'Seguimiento de viajes',
        description: 'Consulta itinerarios, ubicaciones y actividades programadas.',
        icon: MapPin,
        iconBg: 'bg-orange-50',
        iconColor: 'text-orange-500',
    },
];

const getInitials = (name) => {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
};

const ChildDetailRow = ({ icon: Icon, label, value }) => (
    <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0 text-brand" strokeWidth={2} />
        <p className="text-sm text-gray-800">
            <span className="font-semibold">{label}:</span>{' '}
            <span>{value || 'No definido'}</span>
        </p>
    </div>
);

const SERVICE_CARD_THEMES = {
    red: {
        iconBg: 'bg-red-50',
        iconColor: 'text-brand',
        button: 'bg-brand hover:bg-brand-dark',
    },
    orange: {
        iconBg: 'bg-orange-50',
        iconColor: 'text-orange-500',
        button: 'bg-orange-500 hover:bg-orange-600',
    },
    blue: {
        iconBg: 'bg-blue-50',
        iconColor: 'text-blue-600',
        button: 'bg-blue-600 hover:bg-blue-700',
    },
    green: {
        iconBg: 'bg-green-50',
        iconColor: 'text-green-600',
        button: 'bg-green-600 hover:bg-green-700',
    },
};

const ServiceCard = ({ icon: Icon, title, description, status, link, color = 'red', buttonLabel = 'Entrar', onClick = null }) => {
    const theme = SERVICE_CARD_THEMES[color] ?? SERVICE_CARD_THEMES.red;
    const buttonClassName = 'block w-full rounded-xl py-2.5 text-sm font-semibold text-white transition-colors';

    if (status === 'disabled') {
        return (
            <div className="relative flex h-full flex-col rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center shadow-sm">
                <span className="absolute right-3 top-3 rounded-full bg-red-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                    Próximamente
                </span>
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-gray-200">
                    <Icon className="h-7 w-7 text-gray-500" strokeWidth={2} />
                </div>
                <h2 className="mb-2 text-lg font-bold text-gray-500">{title}</h2>
                <p className="mb-6 flex-1 text-sm leading-relaxed text-gray-400">{description}</p>
                <div className={`${buttonClassName} cursor-not-allowed bg-gray-300 text-white`}>
                    No Disponible
                </div>
            </div>
        );
    }

    const actionClassName = `${buttonClassName} ${theme.button}`;

    return (
        <div className="flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-sm">
            <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${theme.iconBg}`}>
                <Icon className={`h-7 w-7 ${theme.iconColor}`} strokeWidth={2} />
            </div>
            <h2 className="mb-2 text-lg font-bold text-gray-900">{title}</h2>
            <p className="mb-6 flex-1 text-sm leading-relaxed text-gray-500">{description}</p>
            {link ? (
                <Link href={link} className={actionClassName}>
                    {buttonLabel}
                </Link>
            ) : (
                <button type="button" onClick={onClick} className={actionClassName}>
                    {buttonLabel}
                </button>
            )}
        </div>
    );
};

export default function Welcome({ auth, laravelVersion, phpVersion, user_with_children }) {
    const { auth: authProps, flash } = usePage().props;
    const user = authProps.user;
    const userWithChildren = user_with_children || user;
    const hijos = userWithChildren?.hijos ?? [];
    const needsChildRegistration = Boolean(user && !auth.user?.is_admin && hijos.length === 0);
    const canAddAnotherChild = Boolean(user && !auth.user?.is_admin && hijos.length > 0);
    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [showCreateHijoModal, setShowCreateHijoModal] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedChild, setSelectedChild] = useState(null);
    const [selectedGroup, setSelectedGroup] = useState(null);
    // Evita mostrar el toast de registro más de una vez en el mismo montaje
    const registrationToastShown = useRef(false);
    
    // Estados para geolocalización
    const [currentAddress, setCurrentAddress] = useState('Obteniendo ubicación...');
    const [lastUpdate, setLastUpdate] = useState(null);
    const [locationAccuracy, setLocationAccuracy] = useState(null);
    const [lastLocation, setLastLocation] = useState(null);
    const [locationLoading, setLocationLoading] = useState(false);
    const [locationError, setLocationError] = useState(null);
    
    // Hook de geolocalización
    const { 
        location, 
        loading: geoLoading, 
        error: geoError, 
        getCurrentPosition,
        getAccuracyInfo,
        formatCoordinates 
    } = useGeolocation();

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

    // Toast post-registro: aparece después de la transición a Welcome
    useEffect(() => {
        const toast = flash?.registration_toast;
        if (!toast?.title || registrationToastShown.current) {
            return;
        }

        registrationToastShown.current = true;

        const timer = setTimeout(() => {
            showToast(toast.title, 'success', 'top-end', toast.text || '');
        }, 450);

        return () => clearTimeout(timer);
    }, [flash?.registration_toast]);

    // Inicializar grupo seleccionado cuando cambia el hijo
    useEffect(() => {
        if (selectedChild && selectedChild.inscripciones && selectedChild.inscripciones.length > 0) {
            setSelectedGroup(selectedChild.inscripciones[0].grupo);
        } else {
            setSelectedGroup(null);
        }
        setLastLocation(null);
        setCurrentAddress('Obteniendo ubicación...');
    }, [selectedChild]);

    // Efecto para animaciones de carga
    useEffect(() => {
        const timer = setTimeout(() => setIsLoading(false), 1000);
        return () => clearTimeout(timer);
    }, []);

    // Cargar última ubicación solo al abrir el mapa (evita Mapbox en cada visita al home)
    useEffect(() => {
        if (showLocationModal && selectedChild && selectedChild.id) {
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
                        credentials: 'same-origin'
                    });

                    if (response.status === 404) {
                        setLastLocation(null);
                        setCurrentAddress('Sin datos de ubicación');
                        setLocationError(null);
                        return;
                    }

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                    }

                    const data = await response.json();
                    const location = data.location;
                    const hasCoords = location?.latitude != null && location?.longitude != null;

                    if (data.success && hasCoords) {
                        setLastLocation(location);
                        setLastUpdate(new Date(location.timestamp));
                        
                        try {
                            const addressData = await mapboxService.reverseGeocode(
                                location.longitude, 
                                location.latitude
                            );
                            setCurrentAddress(addressData.address);
                        } catch (geoError) {
                            console.error('Error en geocodificación inversa:', geoError);
                            setCurrentAddress('Dirección no disponible');
                        }
                    } else {
                        // Hijo sin evento de trazabilidad: estado vacío, no error rojo.
                        setLastLocation(null);
                        setCurrentAddress('Sin datos de ubicación');
                        setLocationError(null);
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
        }
    }, [selectedChild, showLocationModal]);

    // Asignar token globalmente para SimpleMap
    useEffect(() => {
        window.mapboxToken = 'pk.eyJ1IjoiZnJhbGNoIiwiYSI6ImNtZXJ0ZGk1bzBhcDcyaXBxOGpvY3F5bjcifQ.jBkOkpE1eJoYVs-g5BifWA';
    }, []);

    // Si no hay usuario, no renderizar nada mientras se redirige
    if (!user) {
        return null;
    }

    const selectedInscripcion = selectedChild?.inscripciones?.find(
        (inscripcion) => inscripcion.grupo?.id === selectedGroup?.id
    ) ?? selectedChild?.inscripciones?.[0] ?? null;
    const activeGrupo = selectedInscripcion?.grupo ?? selectedGroup;
    const activePaquete = activeGrupo?.paquete;
    const destinoLabel = activePaquete?.nombre
        || (activePaquete?.destino ? `Viaje a ${activePaquete.destino}` : null);
    const tcName = selectedInscripcion?.subgrupo?.tc?.name;
    const fechaViaje = activeGrupo
        ? `${formatDateSafe(activeGrupo.fecha_inicio)} – ${formatDateSafe(activeGrupo.fecha_fin)}`
        : null;
    const esFullDay = activeGrupo?.tipo_viaje === TIPO_VIAJE_FULL_DAY;


    return (
        <>
            <Head title="Bienvenido - Viajes Roxana">
                <style>{`html, body { background-color: #fff1f2; }`}</style>
            </Head>
            
            {/* Loading overlay */}
            {isLoading && (
                <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
                    <div className="text-center space-y-4">
                        <div className="w-16 h-16 border-4 border-red-200 border-t-red-600 rounded-full animate-spin"></div>
                        <p className="text-gray-600 font-medium">Cargando tu experiencia...</p>
                    </div>
                </div>
            )}

            <div className="min-h-screen bg-[#fff1f2]">
                
                {/* Header original simple (SIN banda azul) */}
                <nav className="bg-[#d52e27] backdrop-blur border-b border-gray-200 shadow-sm sticky top-0 z-50">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="flex h-16 items-center justify-between">
                            <div className="flex">
                                <div className="flex shrink-0 items-center">
                                    <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity duration-200">
                                        <img 
                                            src="/imgs/logo-roxana-blanco.png"  
                                            alt="Viajes Roxana" 
                                            className="h-12 w-auto" 
                                        />
                                    </Link>
                                </div>

                                {auth.user && auth.user.is_admin && <AppNavigation />}

                            </div>

                            <div className="hidden sm:ms-6 sm:flex sm:items-center sm:gap-3">
                                {auth.user ? (
                                    <div className="relative ms-3">
                                        <Dropdown>
                                            <Dropdown.Trigger>
                                                <span className="inline-flex rounded-md">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center px-4 py-2 border border-red-200 text-sm leading-4 font-medium rounded-xl text-red-600 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-200 shadow-sm"
                                                    >
                                                        <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center mr-2">
                                                            <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                            </svg>
                                                        </div>
                                                        {user?.name || 'Usuario'}

                                                        <svg
                                                            className="-me-0.5 ms-2 h-4 w-4"
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            viewBox="0 0 20 20"
                                                            fill="currentColor"
                                                        >
                                                            <path
                                                                fillRule="evenodd"
                                                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                                clipRule="evenodd"
                                                            />
                                                        </svg>
                                                    </button>
                                                </span>
                                            </Dropdown.Trigger>

                                            <Dropdown.Content>

                                                <Dropdown.Link href={route('profile.edit')}>
                                                    Perfil
                                                </Dropdown.Link>
                                                <Dropdown.Link
                                                    href={route('logout')}
                                                    method="post"
                                                    as="button"
                                                >
                                                    Cerrar sesión
                                                </Dropdown.Link>
                                            </Dropdown.Content>
                                        </Dropdown>
                                    </div>
                                ) : (
                                    <div className="flex space-x-4">
                                        <Link
                                            href={route('login')}
                                            className="text-white hover:text-red-200 px-3 py-2 rounded-md text-sm font-medium transition-colors"
                                        >
                                            Iniciar Sesión
                                        </Link>
                                        <Link
                                            href={route('register')}
                                            className="bg-white text-[#d52e27] hover:bg-red-50 px-4 py-2 rounded-md text-sm font-medium transition-colors"
                                        >
                                            Registrarse
                                        </Link>
                                    </div>
                                )}
                            </div>

                            {/* Mobile menu button */}
                            <div className="-me-2 flex items-center sm:hidden">
                                <button
                                    onClick={() => setShowingNavigationDropdown((previousState) => !previousState)}
                                    className="inline-flex items-center justify-center rounded-md p-2 text-white hover:bg-red-500 hover:text-white focus:bg-red-500 focus:text-white focus:outline-none transition duration-150 ease-in-out"
                                >
                                    <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                                        <path
                                            className={!showingNavigationDropdown ? 'inline-flex' : 'hidden'}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M4 6h16M4 12h16M4 18h16"
                                        />
                                        <path
                                            className={showingNavigationDropdown ? 'inline-flex' : 'hidden'}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="2"
                                            d="M6 18L18 6M6 6l12 12"
                                        />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Mobile Navigation Menu */}
                    <div className={(showingNavigationDropdown ? 'block' : 'hidden') + ' sm:hidden'}>
                        <div className="space-y-1 pb-3 pt-2">
                            {/* Mobile user info */}
                            {auth.user && (
                                <div className="border-t border-red-400 pb-1 pt-4">
                                    <div className="px-4">
                                        <div className="text-base font-medium text-white">{user?.name}</div>
                                        <div className="text-sm font-medium text-red-200">{user?.email}</div>
                                    </div>

                                    <div className="mt-3 space-y-1">
                                        {/* Admin navigation for mobile */}
                                        {auth.user.is_admin && <AppNavigation variant="mobile" />}

                                        {canAddAnotherChild && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowingNavigationDropdown(false);
                                                    setShowCreateHijoModal(true);
                                                }}
                                                className="block w-full px-4 py-2 text-start text-sm leading-5 text-white transition duration-150 ease-in-out hover:bg-red-500 focus:bg-red-500 focus:outline-none"
                                            >
                                                Vincular hijo
                                            </button>
                                        )}
                                        <ResponsiveNavLink href={route('profile.edit')} className="text-white hover:bg-red-500">
                                            Perfil
                                        </ResponsiveNavLink>
                                        <ResponsiveNavLink method="post" href={route('logout')} as="button" className="text-white hover:bg-red-500">
                                            Cerrar sesión
                                        </ResponsiveNavLink>
                                    </div>
                                </div>
                            )}
                            
                            {/* Mobile guest links */}
                            {!auth.user && (
                                <div className="space-y-1 px-4 pt-2">
                                    <ResponsiveNavLink href={route('login')} className="text-white hover:bg-red-500">
                                        Iniciar Sesión
                                    </ResponsiveNavLink>
                                    <ResponsiveNavLink href={route('register')} className="text-white hover:bg-red-500">
                                        Registrarse
                                    </ResponsiveNavLink>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>

                {/* Hero Section completamente rediseñado */}
                <section className="relative">
                    <div className={`relative mx-auto max-w-7xl px-6 ${needsChildRegistration ? 'pt-8 pb-10 lg:pt-10' : 'py-12 lg:py-16'}`}>
                        <div className={`flex flex-col lg:flex-row gap-10 lg:gap-16 ${needsChildRegistration ? 'items-start' : 'items-start lg:items-center'}`}>
                            <div className="flex-1 space-y-6 text-left">
                                {!needsChildRegistration && selectedChild && (
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="relative inline-flex h-12 min-w-64 items-center overflow-hidden rounded-[10px] border border-red-600 bg-white">
                                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-l-[10px] rounded-r-[5px] bg-rose-100 text-xl font-semibold leading-8 text-red-600">
                                                {getInitials(selectedChild.nombres)}
                                            </div>
                                            {hijos.length > 1 ? (
                                                <>
                                                    <select
                                                        value={selectedChild.id}
                                                        onChange={(e) => {
                                                            const child = hijos.find((hijo) => hijo.id == e.target.value);
                                                            setSelectedChild(child);
                                                        }}
                                                        className="h-12 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent py-0 pl-3 pr-10 text-xl font-medium text-black focus:outline-none"
                                                        aria-label="Seleccionar hijo"
                                                    >
                                                        {hijos.map((hijo) => (
                                                            <option key={hijo.id} value={hijo.id}>
                                                                {hijo.nombres}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    
                                                </>
                                            ) : (
                                                <span className="truncate px-3 pr-4 text-xl font-medium text-black">
                                                    {selectedChild.nombres}
                                                </span>
                                            )}
                                        </div>

                                        {canAddAnotherChild && (
                                            <button
                                                type="button"
                                                onClick={() => setShowCreateHijoModal(true)}
                                                className="inline-flex h-12 items-center gap-2.5 rounded-[10px] bg-blue-100 px-5 text-base font-medium text-sky-600 transition-colors hover:bg-blue-200/80"
                                            >
                                                <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                                                Agregar otro hijo
                                            </button>
                                        )}
                                    </div>
                                )}

                                <div className={needsChildRegistration ? 'space-y-3' : 'space-y-3'}>
                                    <h1 className="text-4xl lg:text-5xl font-extrabold text-brand leading-tight">
                                        ¡Hola, {user?.name || 'Usuario'}!
                                    </h1>

                                    <p className="text-lg text-gray-600 leading-relaxed max-w-2xl">
                                        {needsChildRegistration ? (
                                            <>
                                                Bienvenid@ a la intranet de{' '}
                                                <span className="font-semibold text-brand">Viajes Roxana</span>.
                                            </>
                                        ) : (
                                            <>
                                                Te damos la bienvenida a{' '}
                                                <span className="font-semibold text-brand">Viajes Roxana</span>.
                                            </>
                                        )}
                                    </p>

                                    {needsChildRegistration && (
                                        <div className="max-w-lg rounded-3xl bg-white p-8 shadow-xl border border-gray-100 text-left mt-6">
                                            <div className="flex items-start gap-4">
                                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-50">
                                                    <User className="h-7 w-7 text-brand" strokeWidth={2} />
                                                </div>
                                                <div>
                                                    <h2 className="text-xl font-bold text-gray-900">Comienza Aquí</h2>
                                                    <p className="mt-1 text-gray-500">
                                                        Registra al estudiante para acceder a la información de su viaje.
                                                    </p>
                                                    <Button
                                                        className="mt-5 gap-2 rounded-2xl"
                                                        onClick={() => setShowCreateHijoModal(true)}
                                                    >
                                                        <UserPlus className="h-5 w-5" />
                                                        Vincular Estudiante
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {!needsChildRegistration && selectedChild && (
                                <div className="w-full shrink-0 lg:max-w-sm">
                                    <div className="relative overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-lg">
                                        <div className="absolute inset-y-0 left-0 w-1.5 bg-brand" />
                                        <div className="flex flex-col gap-6 p-6 pl-8 sm:flex-row sm:items-center">
                                            <div className="flex h-20 w-20 shrink-0 items-center justify-center self-start rounded-full bg-red-50 sm:self-center">
                                                <Briefcase className="h-9 w-9 text-brand" strokeWidth={1.5} />
                                            </div>
                                            <div className="min-w-0 space-y-3">
                                                <ChildDetailRow
                                                    icon={Users}
                                                    label="Grupo"
                                                    value={activeGrupo?.nombre}
                                                />
                                                <ChildDetailRow
                                                    icon={MapPin}
                                                    label="Destino"
                                                    value={destinoLabel}
                                                />
                                                <ChildDetailRow
                                                    icon={User}
                                                    label="TC"
                                                    value={tcName}
                                                />
                                                <ChildDetailRow
                                                    icon={Calendar}
                                                    label="Fecha"
                                                    value={fechaViaje}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {needsChildRegistration && (
                                <div className="flex-shrink-0 lg:w-96">
                                    <div className="relative">
                                        {/* <div className="absolute inset-0 rounded-full border-4 border-red-200/50 animate-ping" />
                                        <div className="absolute inset-4 rounded-full border-2 border-orange-200/50 animate-pulse delay-500" /> */}
                                        <div className="relative z-10">
                                            <img
                                                src="/imgs/family_welcome.png"
                                                alt="Roxana - Tu asistente de viajes"
                                                className="mx-auto h-72 w-72 rounded-full border-8 border-white object-cover shadow-2xl transition-transform duration-500 hover:scale-105 lg:h-50 lg:w-96"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Services Grid mejorada */}
                <section className="mx-auto max-w-7xl px-6 pb-20">
                    {needsChildRegistration ? (
                        <div className="space-y-8">
                            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {EMPTY_STATE_BENEFITS.map(({ title, description, icon: Icon, iconBg, iconColor }) => (
                                    <div
                                        key={title}
                                        className="group rounded-3xl bg-white p-10 shadow-xl border border-gray-100 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:border-red-200"
                                    >
                                        <div className="flex items-center gap-5">
                                            <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${iconBg} transition-transform duration-300 group-hover:scale-110`}>
                                                <Icon className={`h-8 w-8 ${iconColor}`} strokeWidth={2} />
                                            </div>
                                            <div>
                                                <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                                                <p className="mt-2 text-gray-600">{description}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                    <>
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">Viaje de <span className="text-red-600">{selectedChild?.nombres}</span></h2>
                        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                            Aquí encontrarás toda la información para acompañar su viaje.
                        </p>
                    </div>

                    <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${esFullDay ? 'xl:grid-cols-3' : 'xl:grid-cols-5'}`}>
                        <ServiceCard
                            icon={Users}
                            title="Perfil"
                            description="Información personal y contactos de emergencia."
                            link={selectedChild ? route('perfil.hijo', selectedChild.id) : undefined}
                            color="red"
                        />

                        <ServiceCard
                            icon={MapPin}
                            title="Ubicación"
                            description="Consulta la ubicación durante el viaje."
                            buttonLabel="Ver Mapa"
                            onClick={() => selectedChild && setShowLocationModal(true)}
                            color="orange"
                        />

                        <ServiceCard
                            icon={Navigation}
                            title="Mis Viajes"
                            description="Itinerario, documentos y comunicados."
                            color="blue"
                            link="/mis-viajes"
                        />

                        {!esFullDay && (
                            <ServiceCard
                                icon={Briefcase}
                                title="Equipaje"
                                description="Registro y control de su equipaje"
                                color="green"
                                link={selectedChild ? route('equipaje.index', { hijo: selectedChild.id }) : route('equipaje.index')}
                            />
                        )}

                        {!esFullDay && (
                            <ServiceCard
                                icon={Users}
                                title="Pagos"
                                description="Vouchers, estado de pagos y comprobantes"
                                color="red"
                                status="disabled"
                            />
                        )}
                    </div>
                    </>
                    )}

                  
                </section>

                {/* Location Modal */}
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

                {/* Create Hijo Modal */}
                <ModalCreateHijo
                    show={showCreateHijoModal}
                    onClose={() => setShowCreateHijoModal(false)}
                    onHijoCreated={() => {
                        router.reload({ only: ['user_with_children'] });
                    }}
                    currentUserId={user?.id ?? auth?.user?.id}
                />

             
            </div>

            <style>{`
                @keyframes marquee {
                    0% { transform: translate3d(100%, 0, 0); }
                    100% { transform: translate3d(-100%, 0, 0); }
                }
                .animate-marquee {
                    animation: marquee 30s linear infinite;
                }
            `}</style>
        </>
    );
}
