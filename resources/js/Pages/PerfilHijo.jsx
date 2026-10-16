import { Head, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Dashboard from '@/Pages/PerfilHijo/Dashboard';
import FichaScreen from '@/Pages/PerfilHijo/FichaScreen';
import FormDatosPersonales from '@/Pages/PerfilHijo/FormDatosPersonales';
import FormFichaNutricional from '@/Pages/PerfilHijo/FormFichaNutricional';
import FormFichaSalud from '@/Pages/PerfilHijo/FormFichaSalud';
import {
    FICHA_SCREENS,
    FICHA_TOASTS,
    getSectionCompletion,
} from '@/Pages/PerfilHijo/utils';
import { showToast } from '@/utils/swal';

export default function PerfilHijo({ hijo, saludFicha, nutricionFicha }) {
    const { flash } = usePage().props;
    const [activeScreen, setActiveScreen] = useState(null);
    const [liveProgress, setLiveProgress] = useState(null);
    const fichaToastShown = useRef(false);
    const openedFromDashboard = useRef(false);

    useEffect(() => {
        try {
            const fromHash = window.location.hash?.replace('#', '');
            if (FICHA_SCREENS.includes(fromHash)) {
                setActiveScreen(fromHash);
            }
        } catch {}
    }, []);

    useEffect(() => {
        const syncFromHistory = () => {
            const screen = window.location.hash.replace('#', '');
            if (!FICHA_SCREENS.includes(screen)) openedFromDashboard.current = false;
            setActiveScreen(FICHA_SCREENS.includes(screen) ? screen : null);
        };
        window.addEventListener('popstate', syncFromHistory);
        return () => window.removeEventListener('popstate', syncFromHistory);
    }, []);

    useEffect(() => {
        try {
            if (activeScreen) localStorage.setItem('perfilHijoActiveTab', activeScreen);
            else localStorage.removeItem('perfilHijoActiveTab');
        } catch {}
    }, [activeScreen]);

    // Toast al guardar una ficha si aún falta otra (Welcome muestra el de las tres listas).
    useEffect(() => {
        const toast = FICHA_TOASTS[flash?.ficha_toast];
        if (!toast?.title || fichaToastShown.current) {
            return;
        }

        fichaToastShown.current = true;
        const timer = setTimeout(() => {
            showToast(toast.title, 'success', 'top-end', toast.text || '');
        }, 300);

        return () => clearTimeout(timer);
    }, [flash?.ficha_toast]);

    const sectionCompletion = useMemo(
        () => getSectionCompletion(hijo, saludFicha, nutricionFicha),
        [hijo?.porcentaje_perfil, saludFicha?.porcentaje_salud, nutricionFicha?.porcentaje_nutricion]
    );

    const openFicha = (screen) => {
        setLiveProgress(null);
        if (!activeScreen) {
            window.history.pushState(null, '', `#${screen}`);
            openedFromDashboard.current = true;
        } else {
            window.history.replaceState(null, '', `#${screen}`);
        }
        setActiveScreen(screen);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const backToDashboard = () => {
        setLiveProgress(null);
        setActiveScreen(null);
        if (openedFromDashboard.current) {
            openedFromDashboard.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, '', window.location.pathname);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const currentPercentage = liveProgress?.percentage
        ?? (activeScreen === 'perfil'
            ? sectionCompletion.perfil
            : activeScreen === 'salud'
                ? sectionCompletion.salud
                : sectionCompletion.nutricion);

    const renderActiveForm = () => {
        if (activeScreen === 'perfil') {
            return <FormDatosPersonales hijo={hijo} onProgressChange={setLiveProgress} />;
        }

        if (hijo?.ver_fichas && activeScreen === 'salud') {
            return (
                <FormFichaSalud
                    saludFicha={saludFicha}
                    hijo={hijo}
                    onProgressChange={setLiveProgress}
                />
            );
        }

        if (hijo?.ver_fichas && activeScreen === 'nutricion') {
            return (
                <FormFichaNutricional
                    nutricionFicha={nutricionFicha}
                    hijo={hijo}
                    onProgressChange={setLiveProgress}
                />
            );
        }

        return null;
    };

    return (
        <AuthenticatedLayout>
            <Head title={`Perfil - ${hijo?.nombres || 'Mi Hijo'}`} />

            <div className="min-h-screen bg-[#fff1f2]">
                {!activeScreen ? (
                    <Dashboard
                        hijo={hijo}
                        sectionCompletion={sectionCompletion}
                        onOpenFicha={openFicha}
                    />
                ) : (
                    <FichaScreen
                        activeScreen={activeScreen}
                        hijo={hijo}
                        percentage={currentPercentage}
                        missingHint={liveProgress?.missingHint}
                        sectionCompletion={sectionCompletion}
                        onBack={backToDashboard}
                    >
                        {renderActiveForm()}
                    </FichaScreen>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
