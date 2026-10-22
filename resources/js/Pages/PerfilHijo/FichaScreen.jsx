import { ArrowLeft } from 'lucide-react';

const TITLES = {
    perfil: 'Datos personales',
    salud: 'Ficha médica',
    nutricion: 'Ficha nutricional',
};

const SUBTITLES = {
    perfil: 'Información del estudiante y contactos de emergencia.',
    salud: 'Salud, alergias y medicamentos del estudiante.',
    nutricion: 'Información sobre alimentación y restricciones.',
};

export default function FichaScreen({ activeScreen, hijo, onBack, children }) {
    return (
        <main className="mx-auto w-full max-w-[820px] px-4 py-5 pb-20 sm:px-6 sm:py-8">
            <button type="button" onClick={onBack} className="mb-5 inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                <ArrowLeft size={19} aria-hidden="true" /> Volver al inicio
            </button>
            <header className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[.12em] text-brand">Formularios · {hijo?.nombres || 'Estudiante'}</p>
                <h1 className="mt-1 text-2xl font-bold leading-tight text-gray-950 sm:text-3xl">{TITLES[activeScreen]}</h1>
                <p className="mt-1 text-base text-gray-700">{SUBTITLES[activeScreen]}</p>
            </header>
            {children}
        </main>
    );
}
