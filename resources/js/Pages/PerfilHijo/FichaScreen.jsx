import { Apple, ArrowLeft, HeartPulse, ShieldCheck, UserRound } from 'lucide-react';
import { formatEscolaridad, getFirstName, SCREEN_HELPERS, SCREEN_PROGRESS_TONES, SCREEN_TITLES } from '@/Pages/PerfilHijo/utils';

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
    sectionCompletion = {},
    onBack,
    children,
}) {
    const tone = SCREEN_PROGRESS_TONES[activeScreen] ?? SCREEN_PROGRESS_TONES.perfil;
    const studentName = hijo?.nombres || 'Mi Hijo';
    const title = activeScreen === 'perfil'
        ? `Datos de ${getFirstName(studentName) || studentName}`
        : `${SCREEN_TITLES[activeScreen]} de ${studentName}`;
    const helper = SCREEN_HELPERS[activeScreen];
    const escolaridad = formatEscolaridad(hijo);
    const completion = {
        ...sectionCompletion,
        [activeScreen]: percentage,
    };
    const trackedSections = hijo?.ver_fichas ? ['perfil', 'salud', 'nutricion'] : ['perfil'];
    const generalProgress = Math.round(trackedSections.reduce(
        (sum, section) => sum + Math.min(Math.max(Number(completion[section]) || 0, 0), 100),
        0,
    ) / trackedSections.length);
    return (
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <button
                type="button"
                onClick={onBack}
                className="mb-5 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-brand transition-colors hover:text-brand-dark"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                Volver al panel de fichas
            </button>

            <header className="rounded-3xl border border-red-100 bg-white px-5 py-6 shadow-sm sm:px-7 sm:py-7">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
                    <div className="flex min-w-0 items-start gap-4">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-brand">
                            {activeScreen === 'salud' ? <HeartPulse className="h-6 w-6" /> : activeScreen === 'nutricion' ? <Apple className="h-6 w-6" /> : <UserRound className="h-6 w-6" />}
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Información del estudiante</p>
                            <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">{title}</h1>
                            {escolaridad && <p className="mt-1 text-sm font-semibold text-gray-600">{escolaridad}</p>}
                            <p className="mt-3 flex items-center gap-2 text-sm text-gray-500"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />Información privada, visible para la familia y el personal autorizado.</p>
                        </div>
                    </div>
                    <div className="w-full shrink-0 rounded-2xl border border-red-100 bg-red-50/50 p-4 lg:w-[360px] xl:w-[440px]" aria-label="Progreso general de las fichas">
                        <div className="flex items-baseline justify-between gap-3">
                            <span className="text-sm font-semibold text-gray-700">Progreso general</span>
                            <span className="text-xl font-bold text-brand">{generalProgress}%</span>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-red-100" role="progressbar" aria-valuenow={generalProgress} aria-valuemin="0" aria-valuemax="100" aria-label="Progreso general">
                            <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${generalProgress}%` }} />
                        </div>
                        <p className="mt-2 text-xs text-gray-600">{generalProgress === 100 ? 'Todos los campos de las fichas están completos.' : `Avance de ${trackedSections.length === 1 ? 'la ficha disponible' : 'las tres fichas'}.`}</p>
                    </div>
                </div>
            </header>

            <section className="mt-5 rounded-2xl border border-red-100 bg-white px-5 py-4 shadow-sm sm:px-6" aria-label={`Avance de ${SCREEN_TITLES[activeScreen]}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-gray-500">Avance de esta ficha</p>
                        <p className={`mt-1 text-base font-bold ${tone.text}`}>
                            {Number(percentage) >= 100 ? 'Campos completos' : Number(percentage) > 0 ? 'En progreso' : 'Sin iniciar'}
                        </p>
                    </div>
                    <span className={`text-lg font-bold ${tone.text}`}>{percentage}%</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={Math.min(Math.max(Number(percentage) || 0, 0), 100)} aria-valuemin="0" aria-valuemax="100" aria-label={`Progreso de ${SCREEN_TITLES[activeScreen]}`}>
                    <div className={`h-full rounded-full transition-all duration-500 ${PROGRESS_BAR[activeScreen] ?? PROGRESS_BAR.perfil}`} style={{ width: `${Math.min(Math.max(Number(percentage) || 0, 0), 100)}%` }} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-gray-600">{helper}</p>
                {missingHint ? (
                    <p className="mt-1 text-sm text-gray-600">Falta: <span className={`font-semibold ${tone.text}`}>{missingHint.label}</span></p>
                ) : null}
            </section>

            <div className="mt-5">{children}</div>
        </div>
    );
}
