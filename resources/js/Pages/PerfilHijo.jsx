import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import FichaScreen from '@/Pages/PerfilHijo/FichaScreen';
import PersonalDetails from '@/Pages/PerfilHijo/PersonalDetails';
import FormDatosPersonales from '@/Pages/PerfilHijo/FormDatosPersonales';
import FormFichaNutricional from '@/Pages/PerfilHijo/FormFichaNutricional';
import FormFichaSalud from '@/Pages/PerfilHijo/FormFichaSalud';
import { FICHA_SCREENS, FICHA_TOASTS, getSectionCompletion } from '@/Pages/PerfilHijo/utils';
import { showToast } from '@/utils/swal';

function screenFromLocation() {
    const value = window.location.hash.replace('#', '');
    return FICHA_SCREENS.includes(value) ? value : 'perfil';
}

export default function PerfilHijo({ hijo, saludFicha, nutricionFicha }) {
    const { flash } = usePage().props;
    const [activeScreen, setActiveScreen] = useState(screenFromLocation);
    const [liveProgress, setLiveProgress] = useState(null);
    const toastShown = useRef(false);

    useEffect(() => {
        const sync = () => {
            setActiveScreen(screenFromLocation());
            setLiveProgress(null);
        };
        window.addEventListener('popstate', sync);
        window.addEventListener('hashchange', sync);
        return () => {
            window.removeEventListener('popstate', sync);
            window.removeEventListener('hashchange', sync);
        };
    }, []);

    useEffect(() => {
        const toast = FICHA_TOASTS[flash?.ficha_toast];
        if (!toast?.title || toastShown.current) return;
        toastShown.current = true;
        const timer = setTimeout(() => showToast(toast.title, 'success', 'top-end', toast.text || ''), 300);
        return () => clearTimeout(timer);
    }, [flash?.ficha_toast]);

    const sectionCompletion = useMemo(
        () => getSectionCompletion(hijo, saludFicha, nutricionFicha),
        [hijo?.porcentaje_perfil, saludFicha?.porcentaje_salud, nutricionFicha?.porcentaje_nutricion]
    );
    const screen = hijo?.ver_fichas || ['perfil', 'emergencia'].includes(activeScreen) ? activeScreen : 'perfil';
    const percentage = liveProgress?.percentage ?? sectionCompletion[screen] ?? 0;

    const goHome = () => {
        window.sessionStorage.setItem('familyTab', 'datos');
        window.sessionStorage.setItem('familySelectedChildId', String(hijo.id));
        router.visit(`/?tab=datos&hijo=${hijo.id}`, {
            replace: true,
            preserveState: false,
            preserveScroll: false,
        });
    };

    const form = screen === 'salud'
        ? <FormFichaSalud saludFicha={saludFicha} hijo={hijo} onProgressChange={setLiveProgress} />
        : screen === 'nutricion'
            ? <FormFichaNutricional nutricionFicha={nutricionFicha} hijo={hijo} onProgressChange={setLiveProgress} />
            : screen === 'emergencia'
                ? <FormDatosPersonales key={`emergencia-${hijo.id}`} hijo={hijo} onProgressChange={setLiveProgress} />
                : <PersonalDetails key={`personal-${hijo.id}`} hijo={hijo} />;

    return (
        <AuthenticatedLayout>
            <Head title={`Información de ${hijo?.nombres || 'mi hijo'}`} />
            <div className="min-h-screen bg-[#fff1f2]">
                <FichaScreen activeScreen={screen} hijo={hijo} percentage={percentage} onBack={goHome}>
                    {form}
                </FichaScreen>
            </div>
        </AuthenticatedLayout>
    );
}
