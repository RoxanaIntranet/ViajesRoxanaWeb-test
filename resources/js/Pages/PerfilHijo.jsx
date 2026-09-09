import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Dashboard from '@/Pages/PerfilHijo/Dashboard';
import FichaScreen from '@/Pages/PerfilHijo/FichaScreen';
import FormDatosPersonales from '@/Pages/PerfilHijo/FormDatosPersonales';
import FormFichaNutricional from '@/Pages/PerfilHijo/FormFichaNutricional';
import FormFichaSalud from '@/Pages/PerfilHijo/FormFichaSalud';
import {
    FICHA_SCREENS,
    getSectionCompletion,
} from '@/Pages/PerfilHijo/utils';

export default function PerfilHijo({ hijo, saludFicha, nutricionFicha }) {
    const [activeScreen, setActiveScreen] = useState(null);
    const [liveProgress, setLiveProgress] = useState(null);

    useEffect(() => {
        try {
            const fromHash = window.location.hash?.replace('#', '');
            if (FICHA_SCREENS.includes(fromHash)) {
                setActiveScreen(fromHash);
            }
        } catch {}
    }, []);

    useEffect(() => {
        try {
            const hash = activeScreen ? `#${activeScreen}` : '';
            window.history.replaceState(null, '', `${window.location.pathname}${hash}`);
            if (activeScreen) {
                localStorage.setItem('perfilHijoActiveTab', activeScreen);
            } else {
                localStorage.removeItem('perfilHijoActiveTab');
            }
        } catch {}
    }, [activeScreen]);

    const sectionCompletion = useMemo(
        () => getSectionCompletion(hijo, saludFicha, nutricionFicha),
        [hijo?.porcentaje_perfil, saludFicha?.porcentaje_salud, nutricionFicha?.porcentaje_nutricion]
    );

    const openFicha = (screen) => {
        setLiveProgress(null);
        setActiveScreen(screen);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const backToDashboard = () => {
        setLiveProgress(null);
        setActiveScreen(null);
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

            <div className="min-h-screen bg-gray-50">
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
                        onNavigate={openFicha}
                    >
                        {renderActiveForm()}
                    </FichaScreen>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
