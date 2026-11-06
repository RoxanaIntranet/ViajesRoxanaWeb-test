import { Link, Head, usePage, router } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import { ShieldCheck, MapPin, User, UserPlus, Briefcase, Users, Calendar, ChevronRight, Navigation, HeartPulse, Apple, Download, CircleHelp } from 'lucide-react';
import { Button } from '@/Components/ui';
import Dropdown from '@/Components/Dropdown';
import AppNavigation from '@/Components/AppNavigation';
import MobileNavigationDrawer from '@/Components/MobileNavigationDrawer';
import ModalCreateHijo from '@/Components/ModalCreateHijo';
import LocationModal from '@/Components/LocationModal';
import EquipajeStatusModal from '@/Components/EquipajeStatusModal';
import mapboxService from '@/services/mapboxService';
import { relevantEnrollment, tripDateRange, tripHeading, shortGroupLabel } from '@/utils/tripPresentation';
import { FICHA_TOASTS } from '@/Pages/PerfilHijo/utils';
import { showToast } from '@/utils/swal';
import { TIPO_VIAJE_FULL_DAY } from '@/utils/tipoViaje';
import { EMPTY_LOCATION_TITLE, readLastLocationResponse } from '@/utils/locationHelpers';
import './welcome.css';

const formState = (percentage) => {
    if (Number(percentage) >= 100) return 'Completado';
    if (Number(percentage) > 0) return 'En progreso';
    return 'Pendiente';
};

function FamilyRow({ icon: Icon, title, description, status, action = 'Editar', href, onClick, disabled = false }) {
    const content = <>
        <span className="family-row-icon"><Icon size={21} aria-hidden="true" /></span>
        <span className="family-row-copy"><strong>{title}</strong><small>{description}</small>{status && <span className="family-row-status">{status}</span>}</span>
        <span className="family-row-action">{disabled ? 'No disponible' : action}<ChevronRight size={18} aria-hidden="true" /></span>
    </>;
    if (disabled) return <div className="family-row is-disabled">{content}</div>;
    if (href) return <Link href={href} className="family-row">{content}</Link>;
    return <button type="button" onClick={onClick} className="family-row">{content}</button>;
}

export default function Welcome({ auth, laravelVersion, phpVersion, user_with_children, autorizaciones_pendientes = [] }) {
    const { auth: authProps, flash } = usePage().props;
    const user = authProps.user;
    const userWithChildren = user_with_children || user;
    const hijos = userWithChildren?.hijos ?? [];
    const needsChildRegistration = Boolean(user && !auth.user?.is_admin && hijos.length === 0);
    const canAddAnotherChild = Boolean(user && !auth.user?.is_admin && hijos.length > 0);
    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [showEquipajeModal, setShowEquipajeModal] = useState(false);
    const [showCreateHijoModal, setShowCreateHijoModal] = useState(false);
    const [selectedChild, setSelectedChild] = useState(null);
    const [familyTab, setFamilyTab] = useState('datos');
    const [showExportHint, setShowExportHint] = useState(false);
    // Evita mostrar el toast de registro o de ficha más de una vez en el mismo montaje
    const feedbackToastShown = useRef(false);
    const comprobanteDescargado = useRef(false);
    
    // Estados para geolocalización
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
            const requested = new URLSearchParams(window.location.search).get('hijo')
                || window.sessionStorage.getItem('familySelectedChildId');
            setSelectedChild(userWithChildren.hijos.find((child) => String(child.id) === String(requested)) || userWithChildren.hijos[0]);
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

    // Toast post-registro o al guardar una ficha: aparece después de la transición a Welcome
    useEffect(() => {
        if (feedbackToastShown.current) {
            return;
        }

        const registration = flash?.registration_toast;
        const ficha = FICHA_TOASTS[flash?.ficha_toast];
        const toast = registration?.title
            ? { title: registration.title, text: registration.text || '' }
            : ficha;

        if (!toast?.title) {
            return;
        }

        feedbackToastShown.current = true;

        const timer = setTimeout(() => {
            showToast(toast.title, 'success', 'top-end', toast.text || '');
        }, 450);

        return () => clearTimeout(timer);
    }, [flash?.registration_toast, flash?.ficha_toast]);

    // La confirmación ya dejó al padre en el inicio. Este clic pide el PDF sin sacar de la página.
    useEffect(() => {
        const url = flash?.comprobante_url;
        if (!url || comprobanteDescargado.current) {
            return;
        }

        comprobanteDescargado.current = true;
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.rel = 'noopener';
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
    }, [flash?.comprobante_url]);

    useEffect(() => {
        setLastLocation(null);
        setCurrentAddress('Obteniendo ubicación...');
    }, [selectedChild?.id]);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('tab') === 'servicios' || params.get('tab') === 'datos') {
            setFamilyTab(params.get('tab'));
            window.sessionStorage.setItem('familyTab', params.get('tab'));
        } else if (window.sessionStorage.getItem('familyTab') === 'servicios') setFamilyTab('servicios');
    }, []);

    useEffect(() => {
        if (!selectedChild?.id) return;

        window.sessionStorage.setItem('familySelectedChildId', String(selectedChild.id));
        window.sessionStorage.setItem('familyTab', familyTab);

        const url = new URL(window.location.href);
        url.searchParams.set('tab', familyTab);
        url.searchParams.set('hijo', String(selectedChild.id));
        window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }, [selectedChild?.id, familyTab]);

    const changeTab = (nextTab) => {
        setFamilyTab(nextTab);
        window.sessionStorage.setItem('familyTab', nextTab);
    };

    // Cargar última ubicación solo al abrir el mapa (evita Mapbox en cada visita al home)
    useEffect(() => {
        if (showLocationModal && selectedChild && selectedChild.id) {
            const controller = new AbortController();
            setLastLocation(null);
            setLastUpdate(null);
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
                        signal: controller.signal,
                    });

                    const { location } = await readLastLocationResponse(response);
                    if (controller.signal.aborted) return;

                    if (location) {
                        setLastLocation(location);
                        setLastUpdate(new Date(location.timestamp));
                        
                        try {
                            const addressData = await mapboxService.reverseGeocode(
                                location.longitude, 
                                location.latitude
                            );
                            if (!controller.signal.aborted) setCurrentAddress(addressData.address);
                        } catch (geoError) {
                            console.error('Error en geocodificación inversa:', geoError);
                            if (!controller.signal.aborted) setCurrentAddress('Dirección no disponible');
                        }
                    } else {
                        setLastLocation(null);
                        setCurrentAddress(EMPTY_LOCATION_TITLE);
                        setLocationError(null);
                    }
                } catch (error) {
                    if (controller.signal.aborted) return;
                    console.error('Error cargando ubicación del hijo:', error);
                    setLocationError(null);
                    setCurrentAddress(EMPTY_LOCATION_TITLE);
                    setLastLocation(null);
                } finally {
                    if (!controller.signal.aborted) setLocationLoading(false);
                }
            };

            fetchLastLocation();
            const timer = window.setInterval(fetchLastLocation, 30_000);
            return () => { controller.abort(); window.clearInterval(timer); };
        }
    }, [selectedChild, showLocationModal]);


    // Si no hay usuario, no renderizar nada mientras se redirige
    if (!user) {
        return null;
    }

    const selectedInscripcion = relevantEnrollment(selectedChild?.inscripciones);
    const activeGrupo = selectedInscripcion?.grupo;
    const activePaquete = activeGrupo?.paquete;
    const destinoLabel = activePaquete?.nombre
        || (activePaquete?.destino ? `Viaje a ${activePaquete.destino}` : null);
    const tcName = selectedInscripcion?.subgrupo?.tc?.name;
    const fechaViaje = tripDateRange(activeGrupo);
    const esFullDay = activeGrupo?.tipo_viaje === TIPO_VIAJE_FULL_DAY;
    const canSeeFichas = Boolean(activeGrupo?.ver_fichas);
    const tripLabel = tripHeading(activeGrupo);
    const personalDataComplete = Boolean(String(selectedChild?.celular || '').trim());
    const formRows = [
        { id: 'perfil', title: 'Datos personales', description: 'Identidad y datos del estudiante', icon: User, status: personalDataComplete ? 'Completado' : 'Pendiente' },
        { id: 'emergencia', title: 'Contactos de emergencia', description: 'Contactos e indicaciones para una emergencia', icon: ShieldCheck, status: formState(selectedChild?.porcentaje_perfil) },
        ...(canSeeFichas ? [
            { id: 'salud', title: 'Ficha médica', description: 'Salud, alergias y medicamentos', icon: HeartPulse, status: formState(selectedChild?.salud_ficha?.porcentaje_salud) },
            { id: 'nutricion', title: 'Ficha nutricional', description: 'Alimentación y restricciones', icon: Apple, status: formState(selectedChild?.nutricion_ficha?.porcentaje_nutricion) },
        ] : []),
        ...(!esFullDay ? [{ id: 'equipaje', title: 'Equipaje', description: 'Registro e identificación de la maleta', icon: Briefcase, status: (selectedChild?.equipajes?.length || 0) > 0 ? 'Completado' : 'Pendiente' }] : []),
    ];
    const completedForms = formRows.filter((item) => item.status === 'Completado').length;
    const canExportPdf = formRows.every((item) => item.status === 'Completado');


    return (
        <>
            <Head title="Bienvenido - Viajes Roxana">
                <style>{`html, body { background-color: #fff1f2; }`}</style>
            </Head>
            
            <div className="family-home min-h-screen">
                
                {/* Header original simple (SIN banda azul) */}
                <nav className="family-nav bg-[#d52e27] backdrop-blur border-b border-red-800/20 shadow-sm sticky top-0 z-50">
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
                                                {canAddAnotherChild && <Dropdown.Button icon={<UserPlus size={18} />} onClick={() => setShowCreateHijoModal(true)}>Vincular otro hijo</Dropdown.Button>}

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
                                            Crear una cuenta
                                        </Link>
                                    </div>
                                )}
                            </div>

                            {/* Mobile menu button */}
                            <div className="-me-2 flex items-center sm:hidden">
                                <button
                                    onClick={() => setShowingNavigationDropdown((previousState) => !previousState)}
                                    className="inline-flex items-center justify-center rounded-md p-2 text-white hover:bg-red-500 hover:text-white focus:bg-red-500 focus:text-white focus:outline-none transition duration-150 ease-in-out"
                                    aria-label="Abrir menú"
                                    aria-expanded={showingNavigationDropdown}
                                >
                                    <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                </nav>

                <MobileNavigationDrawer
                    isOpen={showingNavigationDropdown}
                    onClose={() => setShowingNavigationDropdown(false)}
                    user={auth.user}
                    onLinkChild={canAddAnotherChild ? () => setShowCreateHijoModal(true) : undefined}
                />

                <section className="family-hero">
                    <div className="family-shell">
                        {needsChildRegistration ? (
                            <div className="family-empty">
                                <h1>¡Hola, {user?.name || 'Usuario'}!</h1>
                                <p>Vincule a su hijo para consultar la información de su viaje.</p>
                                <Button onClick={() => setShowCreateHijoModal(true)}><UserPlus size={19} /> Vincular estudiante</Button>
                            </div>
                        ) : selectedChild && <>
                            <div className="family-student-bar">
                                <span className="family-student-icon"><User size={19} aria-hidden="true" /></span>
                                {hijos.length > 1 ? <>
                                    <h1 className="sr-only">Viaje del estudiante</h1>
                                    <label htmlFor="family-student" className="sr-only">Cambiar estudiante</label>
                                    <select id="family-student" value={selectedChild.id} onChange={(event) => {
                                        const next = hijos.find((child) => String(child.id) === event.target.value);
                                        if (next) {
                                            setSelectedChild(next);
                                            window.sessionStorage.setItem('familySelectedChildId', String(next.id));
                                        }
                                    }}>{hijos.map((child) => <option key={child.id} value={child.id}>{child.nombres}</option>)}</select>
                                </> : <h1>{selectedChild.nombres}</h1>}
                            </div>
                            <article className="family-trip-summary" aria-label={tripLabel}>
                                <img
                                    src={activePaquete?.imagen_url || '/imgs/viajebaner.jpg'}
                                    alt={destinoLabel ? `Viaje a ${destinoLabel}` : 'Viaje de Viajes Roxana'}
                                    onError={(event) => {
                                        if (event.currentTarget.dataset.fallback === '1') return;
                                        event.currentTarget.dataset.fallback = '1';
                                        event.currentTarget.src = '/imgs/viajebaner.jpg';
                                    }}
                                />
                                <div className="family-trip-copy">
                                    <p className="family-trip-label">{tripLabel}</p>
                                    <h2>{activePaquete?.destino || destinoLabel || 'Destino por confirmar'}</h2>
                                    <p><Users size={17} aria-hidden="true" /> {shortGroupLabel(activeGrupo?.nombre)}</p>
                                    <p><Calendar size={17} aria-hidden="true" /> {fechaViaje}</p>
                                    <p><ShieldCheck size={17} aria-hidden="true" /> Coordinador: {tcName || 'Por asignar'}</p>
                                </div>
                            </article>
                        </>}
                    </div>
                </section>

                {!needsChildRegistration && selectedChild && <section className="family-services family-shell" aria-labelledby="family-actions-title">
                    <h2 id="family-actions-title">¿Qué desea hacer?</h2>
                    {autorizaciones_pendientes.length > 0 && <div className="family-auth-list">
                        {autorizaciones_pendientes.map((item) => {
                            const pendiente = item.estado === 'pendiente';
                            const conformidad = item.finalidad === 'conformidad';
                            const elimina = item.finalidad === 'eliminar_cuenta';
                            const titulo = pendiente
                                ? `${elimina ? 'Falta tu respuesta' : conformidad ? 'Falta tu conformidad' : 'Falta tu autorización'} — ${item.titulo}`
                                : item.estado === 'autorizado'
                                    ? `${elimina ? 'Aceptaste eliminar la cuenta' : conformidad ? 'Diste tu conformidad' : 'Autorizaste'} — ${item.titulo}`
                                    : `${elimina ? 'No aceptaste eliminar la cuenta' : conformidad ? 'No diste conformidad' : 'No autorizaste'} — ${item.titulo}`;

                            if (!pendiente) {
                                return (
                                    <a key={item.respuesta_id} href={route('mis-autorizaciones.comprobante', item.respuesta_id)} className="family-auth-card is-done">
                                        <strong>{titulo}</strong>
                                        <span>Respuesta de {item.hijo_nombre}. Toca para descargar el comprobante.</span>
                                    </a>
                                );
                            }

                            return (
                                <Link key={item.respuesta_id} href={route('mis-autorizaciones.show', item.respuesta_id)} className="family-auth-card">
                                    <strong>{titulo}</strong>
                                    <span>{elimina ? 'Toca aquí para leer y confirmar que se elimina tu cuenta y la de tu hijo.' : conformidad ? 'Toca aquí para leer el documento y responder.' : `Para que ${item.hijo_nombre} participe. Toca aquí para leer y responder.`}</span>
                                </Link>
                            );
                        })}
                    </div>}
                    <div className="family-tabs" role="tablist" aria-label="Información del estudiante y del viaje">
                        <button id="tab-datos" type="button" role="tab" aria-selected={familyTab === 'datos'} aria-controls="family-tab-panel" className={familyTab === 'datos' ? 'is-active' : ''} onClick={() => changeTab('datos')}>Llenar formularios</button>
                        <button id="tab-servicios" type="button" role="tab" aria-selected={familyTab === 'servicios'} aria-controls="family-tab-panel" className={familyTab === 'servicios' ? 'is-active' : ''} onClick={() => changeTab('servicios')}>Ver servicios</button>
                    </div>
                    <div id="family-tab-panel" role="tabpanel" aria-labelledby={`tab-${familyTab}`} className={familyTab === 'servicios' ? 'pt-4' : undefined}>
                        {familyTab === 'datos' && <div className="family-list-heading">
                            <span className="family-completion-count">
                                {completedForms} de {formRows.length} completados
                                <span className="family-export-help" onMouseEnter={() => setShowExportHint(true)} onMouseLeave={() => setShowExportHint(false)}>
                                    <button
                                        type="button"
                                        aria-label="Información sobre la exportación PDF"
                                        aria-describedby={showExportHint ? 'family-export-hint' : undefined}
                                        aria-expanded={showExportHint}
                                        onClick={() => setShowExportHint((visible) => !visible)}
                                        onBlur={() => setShowExportHint(false)}
                                        onKeyDown={(event) => { if (event.key === 'Escape') setShowExportHint(false); }}
                                    >
                                        <CircleHelp size={18} aria-hidden="true" />
                                    </button>
                                    {showExportHint && <span id="family-export-hint" role="tooltip" className="family-export-tooltip">Completa las fichas para exportar a PDF.</span>}
                                </span>
                            </span>
                        </div>}
                        <div className="family-row-list">
                            {familyTab === 'datos' ? formRows.map((item) => <FamilyRow key={item.id} icon={item.icon} title={item.title} description={item.description} status={item.status} href={item.id === 'equipaje' ? route('equipaje.index', { hijo: selectedChild.id }) : `${route('perfil.hijo', selectedChild.id)}#${item.id}`} />) : <>
                                <FamilyRow icon={MapPin} title="Ubicación y seguimiento" description="Consulte la ubicación y las actividades del viaje" action="Ver estado" onClick={() => setShowLocationModal(true)} />
                                {!esFullDay && <FamilyRow icon={Briefcase} title="Estado del equipaje" description="Consulte su estado según las fechas del viaje" action="Ver estado" onClick={() => setShowEquipajeModal(true)} />}
                                <FamilyRow icon={Navigation} title="Itinerario y documentos" description="Actividades, documentos y avisos" action="Ver detalles" href={`/mis-viajes?hijo=${selectedChild.id}`} />
                            </>}
                        </div>
                        {familyTab === 'datos' && canExportPdf && (
                            <a
                                href={route('perfil.hijo.pdf', { hijo: selectedChild.id, inscripcion: selectedInscripcion?.id })}
                                className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                            >
                                <Download size={20} aria-hidden="true" /> Exportar PDF
                            </a>
                        )}
                    </div>
                </section>}

                {/* Location Modal */}
                <EquipajeStatusModal show={showEquipajeModal} onClose={() => setShowEquipajeModal(false)} selectedChild={selectedChild} />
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

        </>
    );
}
