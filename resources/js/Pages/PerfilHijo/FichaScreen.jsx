import { Apple, ArrowLeft, Check, HeartPulse, UserRound } from 'lucide-react';
import { formatEscolaridad, getFirstName, SCREEN_HELPERS, SCREEN_PROGRESS_TONES, SCREEN_TITLES } from '@/Pages/PerfilHijo/utils';

const TABS = [
    { id: 'perfil', label: 'Datos', fullLabel: 'Datos personales', icon: UserRound },
    { id: 'salud', label: 'Médica', fullLabel: 'Ficha médica', icon: HeartPulse },
    { id: 'nutricion', label: 'Nutrición', fullLabel: 'Ficha nutricional', icon: Apple },
];

const PROGRESS_BAR = {
    perfil: 'bg-brand',
    salud: 'bg-emerald-500',
    nutricion: 'bg-orange-500',
};

function isComplete(percentage) {
    return Number(percentage) >= 100;
}

export default function FichaScreen({
    activeScreen,
    hijo,
    percentage = 0,
    missingHint = null,
    sectionCompletion = {},
    onBack,
    onNavigate,
    children,
}) {
    const tone = SCREEN_PROGRESS_TONES[activeScreen] ?? SCREEN_PROGRESS_TONES.perfil;
    const studentName = hijo?.nombres || 'Mi Hijo';
    const title = activeScreen === 'perfil'
        ? `Datos de ${getFirstName(studentName) || studentName}`
        : `${SCREEN_TITLES[activeScreen]} de ${studentName}`;
    const helper = SCREEN_HELPERS[activeScreen];
    const escolaridad = formatEscolaridad(hijo);
    const tabs = hijo?.ver_fichas ? TABS : [];
    const completion = {
        ...sectionCompletion,
        [activeScreen]: percentage,
    };

    return (
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <button
                type="button"
                onClick={onBack}
                className="mb-5 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-brand transition-colors hover:text-brand-dark"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                Volver al perfil
            </button>

            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{title}</h1>
            {escolaridad && (
                <p className="mt-1 text-sm font-semibold text-gray-600">{escolaridad}</p>
            )}

            {tabs.length > 1 && (
                <nav className="mt-5 grid grid-cols-3 gap-2" aria-label="Fichas del estudiante">
                    {tabs.map((tab, index) => {
                        const complete = isComplete(completion[tab.id]);
                        const isActive = tab.id === activeScreen;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => onNavigate(tab.id)}
                                aria-current={isActive ? 'page' : undefined}
                                aria-label={`${tab.fullLabel}, ${complete ? 'completa' : 'falta completar'}`}
                                className={`flex min-h-[88px] flex-col items-center justify-center rounded-2xl border-2 px-1.5 py-3 text-center transition-colors ${
                                    isActive
                                        ? 'border-brand bg-red-50 shadow-sm'
                                        : 'border-gray-200 bg-white'
                                }`}
                            >
                                <span
                                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                                        complete
                                            ? 'bg-emerald-500 text-white'
                                            : isActive
                                                ? 'bg-brand text-white'
                                                : 'bg-gray-200 text-gray-600'
                                    }`}
                                >
                                    {complete ? (
                                        <Check className="h-4 w-4" strokeWidth={3} />
                                    ) : (
                                        index + 1
                                    )}
                                </span>
                                <span className={`mt-1.5 text-xs font-bold leading-tight sm:text-sm ${
                                    isActive ? 'text-brand-dark' : 'text-gray-800'
                                }`}
                                >
                                    {tab.label}
                                </span>
                                <span
                                    className={`mt-0.5 text-[11px] font-semibold sm:text-xs ${
                                        complete ? 'text-emerald-700' : 'text-orange-600'
                                    }`}
                                >
                                    {complete ? 'Listo' : 'Falta'}
                                </span>
                            </button>
                        );
                    })}
                </nav>
            )}

            <p className="mt-4 text-sm leading-relaxed text-gray-600">{helper}</p>

            <div className="mt-4">
                <p className={`text-sm font-bold ${tone.text}`}>
                    {Number(percentage) >= 100
                        ? 'Esta ficha está completa'
                        : `${percentage}% completado`}
                </p>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                    <div
                        className={`h-2 rounded-full transition-all duration-500 ${PROGRESS_BAR[activeScreen] ?? PROGRESS_BAR.perfil}`}
                        style={{ width: `${Math.min(Math.max(Number(percentage) || 0, 0), 100)}%` }}
                    />
                </div>
                {missingHint ? (
                    <p className="mt-2 text-sm text-gray-600">
                        Falta: <span className={`font-semibold ${tone.text}`}>{missingHint.label}</span>
                    </p>
                ) : Number(percentage) >= 100 ? (
                    <p className="mt-2 text-sm text-emerald-700">Ya puedes pasar a la siguiente ficha.</p>
                ) : null}
            </div>

            <div className="mt-6">{children}</div>
        </div>
    );
}
