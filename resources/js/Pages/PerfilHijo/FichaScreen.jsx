import { ArrowLeft } from 'lucide-react';

const TITLES = {
    perfil: 'Datos personales',
    emergencia: 'Contactos de emergencia',
    salud: 'Ficha médica',
    nutricion: 'Ficha nutricional',
};

export default function FichaScreen({ activeScreen, hijo, onBack, children }) {
    return (
        <main className="mx-auto w-full max-w-[820px] px-4 py-5 pb-20 sm:px-6 sm:py-8">
            <header className="mb-5 flex items-end justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[.12em] text-brand">Formulario · {hijo?.nombres || 'Estudiante'}</p>
                    <h1 className="mt-1 text-2xl font-bold leading-tight text-gray-950 sm:text-3xl">{TITLES[activeScreen]}</h1>
                </div>
                <button type="button" onClick={onBack} className="inline-flex min-h-11 shrink-0 items-center gap-2 font-semibold text-brand hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                    <ArrowLeft size={19} aria-hidden="true" /> <span className="hidden sm:inline">Volver al inicio</span><span className="sm:hidden">Volver</span>
                </button>
            </header>
            {children}
        </main>
    );
}
