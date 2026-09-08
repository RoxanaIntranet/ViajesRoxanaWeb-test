import { Apple, ArrowLeft, Plus, UserRound } from 'lucide-react';
import { getFirstName, getInitials, formatEscolaridad, SCREEN_HELPERS, SCREEN_PROGRESS_TONES, SCREEN_TITLES } from '@/Pages/PerfilHijo/utils';

const TABS = [
    { id: 'perfil', label: 'Datos personales', icon: UserRound },
    { id: 'salud', label: 'Ficha médica', icon: Plus },
    { id: 'nutricion', label: 'Ficha nutricional', icon: Apple },
];

const TAB_ACTIVE = {
    perfil: 'border-brand bg-red-50 text-brand',
    salud: 'border-emerald-600 bg-emerald-600 text-white',
    nutricion: 'border-brand bg-red-50 text-brand',
};

const TAB_ICON = {
    perfil: 'text-brand',
    salud: 'text-emerald-600',
    nutricion: 'text-orange-500',
};

// Clases completas aquí (archivo .jsx) para que Tailwind las incluya en el CSS.
const PROGRESS_BAR = {
    perfil: 'bg-brand',
    salud: 'bg-emerald-500',
    nutricion: 'bg-orange-500',
};

export default function FichaScreen({
    activeScreen,
    hijo,
    percentage = 0,
    missingHint = null,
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
    const tabs = hijo?.ver_fichas ? TABS : TABS.filter((tab) => tab.id === 'perfil');

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <button
                type="button"
                onClick={onBack}
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-brand transition-colors hover:text-brand-dark"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                Volver al perfil
            </button>

            <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{title}</h1>

                <div className="flex flex-wrap gap-2">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = tab.id === activeScreen;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => onNavigate(tab.id)}
                                className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${
                                    isActive
                                        ? TAB_ACTIVE[tab.id]
                                        : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                                }`}
                            >
                                <span
                                    className={`flex h-6 w-6 items-center justify-center rounded-full ${
                                        isActive && tab.id === 'salud' ? 'bg-white/20' : 'bg-white'
                                    }`}
                                >
                                    <Icon
                                        className={`h-3.5 w-3.5 ${isActive && tab.id === 'salud' ? 'text-white' : TAB_ICON[tab.id]}`}
                                        strokeWidth={2.5}
                                    />
                                </span>
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-red-50 text-sm font-bold text-brand">
                        {hijo?.foto ? (
                            <img src={hijo.foto} alt={hijo.nombres} className="h-full w-full object-cover" />
                        ) : (
                            getInitials(hijo?.nombres)
                        )}
                    </div>
                    <div>
                        {escolaridad && (
                            <p className="text-sm font-bold text-gray-800">{escolaridad}</p>
                        )}
                        <p className={`text-sm text-gray-500 ${escolaridad ? 'mt-0.5' : ''}`}>{helper}</p>
                    </div>
                </div>

                <div className="w-full sm:max-w-xs">
                    <p className={`text-sm font-bold ${tone.text}`}>
                        {activeScreen === 'perfil' && Number(percentage) < 100
                            ? 'Falta el familiar de aviso'
                            : `${percentage}% completado`}
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                        <div
                            className={`h-2 rounded-full transition-all duration-500 ${PROGRESS_BAR[activeScreen] ?? PROGRESS_BAR.perfil}`}
                            style={{ width: `${Math.min(Math.max(Number(percentage) || 0, 0), 100)}%` }}
                        />
                    </div>
                    {activeScreen === 'perfil' && Number(percentage) < 100 ? null : missingHint ? (
                        <p className="mt-2 text-xs text-gray-500">
                            {missingHint.count === 1 ? 'Falta 1 dato' : `Faltan ${missingHint.count} datos`}:{' '}
                            <span className={`font-semibold ${tone.text}`}>{missingHint.label}</span>
                        </p>
                    ) : (
                        <p className="mt-2 text-xs text-gray-400">Todos los datos obligatorios están completos.</p>
                    )}
                </div>
            </div>

            {children}
        </div>
    );
}
