import { Link, Head, usePage, router } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import { Bell, ShieldCheck, MapPin, User, UserPlus } from 'lucide-react';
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
    }, [selectedChild]);

    // Si no hay usuario, no renderizar nada mientras se redirige
    if (!user) {
        return null;
    }

    // Efecto para animaciones de carga
    useEffect(() => {
        const timer = setTimeout(() => setIsLoading(false), 1000);
        return () => clearTimeout(timer);
    }, []);

    // Cargar última ubicación del hijo seleccionado desde BD
    useEffect(() => {
        if (selectedChild && selectedChild.id) {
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

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                    }

                    const data = await response.json();
                    
                    if (data.success && data.location) {
                        setLastLocation(data.location);
                        setLastUpdate(new Date(data.location.timestamp));
                        
                        // Geocodificación inversa con las coordenadas de la BD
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
        }
    }, [selectedChild]);

    // Asignar token globalmente para SimpleMap
    useEffect(() => {
        window.mapboxToken = 'pk.eyJ1IjoiZnJhbGNoIiwiYSI6ImNtZXJ0ZGk1bzBhcDcyaXBxOGpvY3F5bjcifQ.jBkOkpE1eJoYVs-g5BifWA';
    }, []);


    // Componente de tarjeta mejorado
    const ServiceCard = ({ icon, title, description, status, link, color = "red", badge = null, onClick = null }) => {
        const colorClasses = {
            red: "from-red-500 to-red-600 hover:from-red-600 hover:to-red-700",
            orange: "from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700",
            blue: "from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700",
            green: "from-green-500 to-green-600 hover:from-green-600 hover:to-green-700",
            purple: "from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700"
        };

        const bgColorClasses = {
            red: "from-red-100 to-red-200",
            orange: "from-orange-100 to-orange-200",
            blue: "from-blue-100 to-blue-200",
            green: "from-green-100 to-green-200",
            purple: "from-purple-100 to-purple-200"
        };

        if (status === 'disabled') {
            return (
                <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-gray-50 to-gray-100 p-8 shadow-lg border border-gray-200 cursor-not-allowed">
                    <div className="absolute inset-0 bg-gray-200/30"></div>
                    <div className="absolute top-4 right-4 transform rotate-12">
                        <div className="bg-red-500 text-white px-3 py-1 text-xs font-bold rounded-full shadow-lg">
                            PRÓXIMAMENTE
                        </div>
                    </div>
                    <div className="relative z-10 opacity-40">
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-20 h-20 bg-gradient-to-br from-gray-300 to-gray-400 rounded-2xl flex items-center justify-center shadow-lg">
                                {typeof icon === 'string' ? 
                                    <img src={icon} alt={title} className="w-12 h-12 object-contain" /> : 
                                    icon
                                }
                            </div>
                            <h2 className="text-2xl font-bold text-gray-600">{title}</h2>
                            <p className="text-gray-500 text-sm leading-relaxed">{description}</p>
                            <div className="px-6 py-3 bg-gray-300 rounded-2xl text-gray-600 font-semibold text-sm">
                                No Disponible
                            </div>
                        </div>
                    </div>
                </div>
            );
        }

        const handleClick = () => {
            if (onClick) {
                onClick();
            }
        };

        return (
            <div className={`group relative overflow-hidden rounded-3xl bg-white p-8 shadow-xl hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-3 hover:scale-105 cursor-pointer ${badge ? 'ring-4 ring-opacity-50 ring-' + color + '-200' : ''}`}>
                {/* Fondo decorativo animado */}
                <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${bgColorClasses[color]} rounded-full -translate-y-16 translate-x-16 opacity-50 group-hover:opacity-70 transition-opacity duration-500`}></div>
                
                {/* Badge si existe */}
                {badge && (
                    <div className="absolute top-4 right-4">
                        <div className={`bg-${color}-500 text-white px-3 py-1 text-xs font-bold rounded-full shadow-lg animate-pulse`}>
                            {badge}
                        </div>
                    </div>
                )}
                
                <div className="relative z-10">
                    <div className="flex flex-col items-center text-center space-y-6">
                        <div className={`w-20 h-20 bg-gradient-to-br ${colorClasses[color]} rounded-2xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300 group-hover:scale-110`}>
                            {typeof icon === 'string' ? 
                                <img src={icon} alt={title} className="w-12 h-12 object-contain" /> : 
                                icon
                            }
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-2xl font-bold text-gray-900 group-hover:text-gray-800 transition-colors duration-300">{title}</h2>
                            <p className="text-gray-600 text-sm leading-relaxed px-2">{description}</p>
                        </div>
                        
                        {link ? (
                            <Link
                                href={link}
                                className={`inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r ${colorClasses[color]} px-8 py-3 text-white font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105`}
                            >
                                Entrar
                                <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M5 12h14M12 5l7 7-7 7" />
                                </svg>
                            </Link>
                        ) : (
                            <button
                                onClick={handleClick}
                                className={`inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r ${colorClasses[color]} px-8 py-3 text-white font-semibold transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105`}
                            >
                                {title === 'Ubicación' ? 'Ver Mapa' : 'Entrar'}
                                <svg viewBox="0 0 24 24" className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2">
                                    {title === 'Ubicación' ? 
                                        <path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /> :
                                        <path d="M5 12h14M12 5l7 7-7 7" />
                                    }
                                </svg>
                            </button>
                        )}
                    </div>
                </div>

                {/* Efecto hover adicional */}
                <div className="absolute inset-0 bg-gradient-to-t from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl"></div>
            </div>
        );
    };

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
                                                {canAddAnotherChild && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowCreateHijoModal(true)}
                                                        className="block w-full px-4 py-2 text-start text-sm leading-5 text-gray-700 transition duration-150 ease-in-out hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                                                    >
                                                        Vincular hijo
                                                    </button>
                                                )}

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
                    <div className={`relative mx-auto max-w-7xl px-6 ${needsChildRegistration ? 'pt-8 pb-10 lg:pt-10' : 'py-20'}`}>
                        <div className={`flex flex-col lg:flex-row gap-16 ${needsChildRegistration ? 'items-start' : 'items-center'}`}>
                            <div className={`flex-1 space-y-8 ${needsChildRegistration ? 'text-left' : 'text-center lg:text-left'}`}>
                                <div className={needsChildRegistration ? 'space-y-3' : 'space-y-6'}>
                                    <div className="space-y-3">
                                        {/* Selector de hijo con animación */}
                                        {userWithChildren && userWithChildren.hijos && userWithChildren.hijos.length > 1 ? (
                                            <div className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-2xl px-6 py-3 shadow-lg">
                                                <div className="w-3 h-3 bg-blue-400 rounded-full animate-pulse"></div>
                                                <select 
                                                    value={selectedChild?.id || ''} 
                                                    onChange={(e) => {
                                                        const child = userWithChildren.hijos.find(hijo => hijo.id == e.target.value);
                                                        setSelectedChild(child);
                                                    }}
                                                    className="text-blue-700 font-semibold text-sm bg-transparent border-none focus:outline-none cursor-pointer"
                                                >
                                                    {userWithChildren.hijos.map(hijo => (
                                                        <option key={hijo.id} value={hijo.id}>
                                                            Seleccionar hijo: {hijo.nombres}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        ) : userWithChildren && userWithChildren.hijos && userWithChildren.hijos.length === 1 ? (
                                            <div className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-2xl px-6 py-3 shadow-lg">
                                                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                                                <span className="text-green-700 font-semibold text-sm">Hijo: {selectedChild?.nombres}</span>
                                            </div>
                                        ): null}
                                    </div>
                                    
                                    <h1 className="text-5xl lg:text-6xl font-extrabold text-brand leading-tight">
                                        ¡Hola, {user?.name || 'Usuario'}!
                                    </h1>
                                    
                                    <p className="text-lg text-gray-600 leading-relaxed max-w-2xl">
                                        Bienvenid@ a la intranet de <span className="font-semibold text-brand">Viajes Roxana</span>.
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

                                    {!needsChildRegistration && (
                                    <div className="flex flex-wrap gap-6 justify-center lg:justify-start pt-4">
                                        {selectedChild && selectedChild.inscripciones && selectedChild.inscripciones.length > 0 && (
                                            selectedChild.inscripciones.length > 1 ? (
                                                <div className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-2xl px-6 py-3 shadow-lg">
                                                    <div className="w-3 h-3 bg-purple-400 rounded-full animate-pulse"></div>
                                                    <select 
                                                        value={selectedGroup?.id || ''} 
                                                        onChange={(e) => {
                                                            const group = selectedChild.inscripciones.find(insc => insc.grupo.id == e.target.value)?.grupo;
                                                            setSelectedGroup(group);
                                                        }}
                                                        className="text-purple-700 font-semibold text-sm bg-transparent border-none focus:outline-none cursor-pointer"
                                                    >
                                                        {selectedChild.inscripciones.map(inscripcion => (
                                                            <option key={inscripcion.grupo.id} value={inscripcion.grupo.id}>
                                                                Grupo: {inscripcion.grupo.nombre}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            ) : (
                                                <div className="inline-flex flex-col items-start gap-1 bg-white/80 backdrop-blur-sm rounded-2xl px-6 py-3 shadow-lg">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                                                        <span className="text-red-500 font-semibold text-sm">
                                                            Grupo: {selectedChild.inscripciones[0].grupo.nombre}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-gray-600 ml-6">
                                                        Paquete: {selectedChild.inscripciones[0].grupo.paquete?.nombre}
                                                    </div>
                                                    <div className="text-xs text-gray-600 ml-6">
                                                        Fecha: {formatDateSafe(selectedChild.inscripciones[0].grupo.fecha_inicio)} - {formatDateSafe(selectedChild.inscripciones[0].grupo.fecha_fin)}
                                                    </div>
                                                </div>
                                            )
                                        )}
                                        <div className="bg-white/80 backdrop-blur-sm rounded-2xl px-4 py-3 shadow-lg">
                                            <div className="text-2xl font-bold text-green-600">100%</div>
                                            <div className="text-sm text-gray-600">Satisfacción</div>
                                        </div>
                                        <div className="bg-white/80 backdrop-blur-sm rounded-2xl px-4 py-3 shadow-lg">
                                            <div className="text-2xl font-bold text-blue-600">24/7</div>
                                            <div className="text-sm text-gray-600">Soporte</div>
                                        </div>
                                    </div>
                                    )}
                                </div>
                            </div>
                            
                            {/* Roxana con mejor presentación */}
                            <div className="flex-shrink-0 lg:w-96">
                                <div className="relative">
                                    {/* Anillos decorativos animados */}
                                    <div className="absolute inset-0 rounded-full border-4 border-red-200/50 animate-ping"></div>
                                    <div className="absolute inset-4 rounded-full border-2 border-orange-200/50 animate-pulse delay-500"></div>
                                    
                                    {/* Imagen principal */}
                                    <div className="relative z-10">
                                        <img 
                                            src="/imgs/family_welcome.png" 
                                            alt="Roxana - Tu asistente de viajes" 
                                            className="h-72 w-72 lg:h-50 lg:w-96 rounded-full border-8 border-white shadow-2xl object-cover mx-auto hover:scale-105 transition-transform duration-500"
                                        />
                                        
                                        {/* Badge de estado */}
                                        {/* <div className="absolute -bottom-4 -right-4 bg-gradient-to-r from-green-400 to-green-500 w-16 h-16 rounded-full border-4 border-white flex items-center justify-center shadow-lg">
                                            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div> */}

                                        {/* Floating elements */}
                                        {/* <div className="absolute -top-6 -left-6 bg-blue-500 w-12 h-12 rounded-full flex items-center justify-center shadow-lg animate-bounce">
                                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                            </svg>
                                        </div>

                                        <div className="absolute -top-2 -right-8 bg-yellow-400 w-10 h-10 rounded-full flex items-center justify-center shadow-lg animate-bounce delay-300">
                                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div> */}
                                    </div>
                                </div>
                            </div>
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

                    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                        <ServiceCard
                            icon="/imgs/perfilvr.png"
                            title={selectedChild ? `Perfil` : "Perfil hijo"}
                            description="Gestiona tus datos personales, ficha médica y nutricional de forma segura."
                            link={selectedChild ? route('perfil.hijo', selectedChild.id) : undefined}
                            color="red"
                        />

                        <ServiceCard
                            icon={
                                <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            }
                            title="Ubicación"
                            description="Rastrea la ubicación de tu hijo  durante el viaje con GPS de precisión."
                            onClick={() => selectedChild && setShowLocationModal(true)}
                            color="orange"
                            badge="LIVE"
                        />

                        <ServiceCard
                            icon="/imgs/avion.png"
                            title="Mis Viajes"
                            description="Consulta itinerarios, horarios, destinos y toda la información de tus viajes."
                            color="blue"
                            status="enabled"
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
