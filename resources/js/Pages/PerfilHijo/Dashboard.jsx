import { Link } from '@inertiajs/react';
import { Apple, ArrowLeft, HeartPulse, ShieldCheck, UserRound } from 'lucide-react';
import { Button } from '@/Components/ui';
import {
    getActionLabel,
    getInitials,
    getStatusMeta,
    getStatusStyles,
    hasCompleteEmergencyContact,
    normalizeContactosEmergencia,
} from '@/Pages/PerfilHijo/utils';

function FichaCard({
    title,
    icon: Icon,
    iconBg = 'bg-red-50',
    iconColor = 'text-brand',
    percentage = 0,
    statusLabel,
    statusTone = 'red',
    message,
    illustration,
    illustrationAlt,
    buttonLabel,
    onAction,
    required = false,
    disabled = false,
}) {
    const isPending = percentage === 0;
    const styles = getStatusStyles(statusTone);

    return (
        <article className="flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-start gap-3">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                    <Icon className={`h-5 w-5 ${iconColor}`} strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900">{title}</h3>
                        {required && (
                            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand">
                                Obligatoria
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="mb-3">
                {isPending ? (
                    <p className={`text-sm font-bold ${styles.text}`}>
                        <span className="mr-1">•</span>
                        {statusLabel || 'Pendiente'}
                    </p>
                ) : (
                    <div className="flex flex-wrap items-baseline gap-2">
                        <span className={`text-3xl font-bold leading-none ${styles.text}`}>
                            {percentage}%
                        </span>
                        {statusLabel && (
                            <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${styles.badge}`}>
                                {statusLabel}
                            </span>
                        )}
                    </div>
                )}
            </div>

            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                    className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                    style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
                />
            </div>

            {message && (
                <p className="mb-5 min-h-[2.5rem] text-sm leading-relaxed text-gray-500">{message}</p>
            )}

            <div className="mb-5 flex flex-1 items-center justify-center">
                <div className="relative h-36 w-36 sm:h-40 sm:w-40">
                    <img
                        src={illustration}
                        alt={illustrationAlt || title}
                        className="h-full w-full rounded-full object-cover"
                    />
                </div>
            </div>

            <Button
                type="button"
                fullWidth
                size="md"
                disabled={disabled}
                onClick={onAction}
                className="mt-auto rounded-xl py-3 text-sm font-semibold"
            >
                {buttonLabel}
            </Button>
        </article>
    );
}

export default function Dashboard({ hijo, sectionCompletion, onOpenFicha }) {
    const perfilPct = sectionCompletion.perfil;
    const saludPct = sectionCompletion.salud;
    const nutricionPct = sectionCompletion.nutricion;

    const hasEmergencyContact = hasCompleteEmergencyContact(normalizeContactosEmergencia(hijo));

    // ver_fichas ya no es del hijo: el backend lo calcula según el grupo de inscripción.
    const trackedSections = hijo?.ver_fichas
        ? [perfilPct, saludPct, nutricionPct]
        : [perfilPct];

    const generalProgress = Math.round(
        trackedSections.reduce((sum, value) => sum + value, 0) / trackedSections.length
    );
    const fichasNeedingAttention = trackedSections.filter((value) => value < 100).length;

    const perfilStatus = getStatusMeta(perfilPct);
    const saludStatus = getStatusMeta(saludPct);
    const nutricionStatus = getStatusMeta(nutricionPct);

    const perfilMessage = perfilPct === 100
        ? 'Tu perfil personal está completo.'
        : !hasEmergencyContact
            ? 'Falta 1 dato: contacto de emergencia.'
            : 'Completa los datos personales pendientes.';

    const saludMessage = saludPct === 0
        ? 'Completa la ficha médica obligatoria del viaje.'
        : saludPct === 100
            ? 'Ficha médica completada.'
            : 'Continúa con las secciones pendientes de la ficha médica.';

    const nutricionMessage = nutricionPct === 0
        ? 'Aún no has iniciado esta ficha obligatoria.'
        : nutricionPct === 100
            ? 'Ficha nutricional completada.'
            : 'Continúa con las secciones pendientes de la ficha nutricional.';

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <Link
                href="/"
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-brand transition-colors hover:text-brand-dark"
            >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                Volver al panel familiar
            </Link>

            <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-brand bg-white text-2xl font-bold text-brand shadow-sm">
                    {hijo?.foto ? (
                        <img
                            src={hijo.foto}
                            alt={hijo.nombres}
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        getInitials(hijo?.nombres)
                    )}
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                        Perfil de {hijo?.nombres || 'Mi Hijo'}
                    </h1>
                    <p className="mt-2 text-sm text-gray-600">
                        Mantén actualizada la información para un viaje seguro
                    </p>
                </div>
            </div>

            <section className="mb-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                <p className="text-lg font-bold text-brand">
                    Progreso general: {generalProgress}%
                </p>
                <p className="mt-1 text-sm text-gray-500">
                    {fichasNeedingAttention === 0
                        ? 'Todas las fichas están completas.'
                        : `${fichasNeedingAttention} ${fichasNeedingAttention === 1 ? 'ficha necesita' : 'fichas necesitan'} atención`}
                </p>
                <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-gray-200">
                    <div
                        className="h-full rounded-full bg-brand transition-all duration-500"
                        style={{ width: `${generalProgress}%` }}
                    />
                </div>
            </section>

            <div className={`grid gap-5 ${hijo?.ver_fichas ? 'md:grid-cols-3' : 'md:grid-cols-1 md:max-w-md'}`}>
                <FichaCard
                    title="Datos personales"
                    icon={UserRound}
                    iconBg="bg-red-50"
                    iconColor="text-brand"
                    percentage={perfilPct}
                    statusLabel={perfilStatus.label}
                    statusTone={perfilStatus.tone}
                    message={perfilMessage}
                    illustration="/imgs/datos_personales.png"
                    illustrationAlt="Datos personales"
                    buttonLabel={getActionLabel(perfilPct, 'perfil')}
                    onAction={() => onOpenFicha('perfil')}
                />

                {hijo?.ver_fichas && (
                    <>
                        <FichaCard
                            title="Ficha médica"
                            icon={HeartPulse}
                            iconBg="bg-emerald-50"
                            iconColor="text-emerald-600"
                            percentage={saludPct}
                            statusLabel={saludStatus.label}
                            statusTone={saludStatus.tone}
                            message={saludMessage}
                            illustration="/imgs/ficha_medica.png"
                            illustrationAlt="Ficha médica"
                            buttonLabel={getActionLabel(saludPct, 'salud')}
                            onAction={() => onOpenFicha('salud')}
                            required
                        />

                        <FichaCard
                            title="Ficha nutricional"
                            icon={Apple}
                            iconBg="bg-orange-50"
                            iconColor="text-orange-500"
                            percentage={nutricionPct}
                            statusLabel={nutricionStatus.label}
                            statusTone={nutricionStatus.tone}
                            message={nutricionMessage}
                            illustration="/imgs/ficha_nutricional.png"
                            illustrationAlt="Ficha nutricional"
                            buttonLabel={getActionLabel(nutricionPct, 'nutricion')}
                            onAction={() => onOpenFicha('nutricion')}
                            required
                        />
                    </>
                )}
            </div>

            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50">
                    <ShieldCheck className="h-5 w-5 text-brand" strokeWidth={2} />
                </div>
                <p className="text-sm leading-relaxed text-gray-600">
                    La pulsera permitirá al personal autorizado consultar la información necesaria durante el viaje.
                </p>
            </div>
        </div>
    );
}
