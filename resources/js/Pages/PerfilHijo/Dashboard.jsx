import { Link } from '@inertiajs/react';
import {
    Apple,
    ArrowLeft,
    ChevronRight,
    HeartPulse,
    ShieldCheck,
    UserRound,
} from 'lucide-react';
import { Button } from '@/Components/ui';
import './dashboard.css';
import {
    formatEscolaridad,
    getActionLabel,
    getInitials,
    getStatusMeta,
    hasCompleteEmergencyContact,
    normalizeContactosEmergencia,
} from '@/Pages/PerfilHijo/utils';

const CARD_THEMES = {
    perfil: {
        iconBg: 'bg-red-50 border-red-100/80',
        iconColor: 'text-brand',
        barColor: 'bg-brand',
        hoverBorder: 'hover:border-red-200 hover:shadow-red-500/5',
        chevronHover: 'group-hover:text-brand',
    },
    salud: {
        iconBg: 'bg-emerald-50 border-emerald-100/80',
        iconColor: 'text-emerald-600',
        barColor: 'bg-emerald-500',
        hoverBorder: 'hover:border-emerald-200 hover:shadow-emerald-500/5',
        chevronHover: 'group-hover:text-emerald-600',
    },
    nutricion: {
        iconBg: 'bg-orange-50 border-orange-100/80',
        iconColor: 'text-orange-500',
        barColor: 'bg-orange-500',
        hoverBorder: 'hover:border-orange-200 hover:shadow-orange-500/5',
        chevronHover: 'group-hover:text-orange-500',
    },
};

function FichaCard({
    variant = 'perfil',
    title,
    subtitle,
    icon: Icon,
    percentage = 0,
    statusLabel,
    message,
    illustration,
    illustrationAlt,
    buttonLabel,
    onAction,
    required = false,
    disabled = false,
    isExpanded = false, // Modo horizontal amplio cuando hay 1 sola tarjeta
}) {
    const theme = CARD_THEMES[variant] || CARD_THEMES.perfil;
    const clampedPct = Math.min(Math.max(Number(percentage || 0), 0), 100);
    const isPending = clampedPct === 0;

    const badgeStyle = variant === 'perfil'
        ? 'bg-red-50 text-brand ring-1 ring-red-600/15'
        : variant === 'salud'
            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15'
            : 'bg-orange-50 text-orange-700 ring-1 ring-orange-600/15';

    const actionStyle = variant === 'salud'
        ? '!bg-emerald-600 hover:!bg-emerald-700 focus:!ring-emerald-200'
        : variant === 'nutricion'
            ? '!bg-orange-500 hover:!bg-orange-600 focus:!ring-orange-200'
            : '';

    const statusTextColor = isPending
        ? 'text-gray-400'
        : variant === 'perfil'
            ? 'text-brand'
            : variant === 'salud'
                ? 'text-emerald-600'
                : 'text-orange-500';

    if (isExpanded) {
        // DISEÑO HORIZONTAL AMPLIO (Opción B para cuando ver_fichas es false)
        return (
            <article
                onClick={!disabled ? onAction : undefined}
                className={`group relative flex flex-col md:flex-row items-center justify-between gap-6 rounded-2xl border border-gray-200/80 bg-white p-6 sm:p-8 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
                    !disabled ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                } ${theme.hoverBorder}`}
            >
                {/* Izquierda: Icono, Títulos, Barra de Progreso y Mensaje */}
                <div className="flex-1 w-full">
                    <div className="flex items-start gap-4">
                        <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${theme.iconBg}`}>
                            <Icon className={`h-7 w-7 ${theme.iconColor}`} strokeWidth={2} />
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-xl font-bold text-gray-900 group-hover:text-black">
                                    {title}
                                </h3>
                                {required && (
                                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                                        Obligatoria
                                    </span>
                                )}
                                <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ml-auto md:ml-0 ${badgeStyle}`}>
                                    {clampedPct}%
                                </span>
                            </div>
                            <p className="mt-1 text-sm text-gray-500 leading-relaxed">
                                {subtitle}
                            </p>

                            {/* Barra de Progreso Interna */}
                            <div className="mt-4">
                                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                                    <div
                                        className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
                                        style={{ width: `${clampedPct}%` }}
                                    />
                                </div>
                                <div className="mt-2 flex items-center justify-between text-xs">
                                    <span className={`font-bold ${statusTextColor}`}>
                                        {statusLabel || (isPending ? 'Pendiente' : 'En progreso')}
                                    </span>
                                    {message && <span className="text-gray-500">{message}</span>}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Centro/Derecha: Ilustración y Botón */}
                <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-4 md:pt-0 border-gray-100">
                    <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0 transition-transform duration-300 group-hover:scale-105">
                        <img
                            src={illustration}
                            alt={illustrationAlt || title}
                            className="h-full w-full rounded-full object-contain"
                        />
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="w-44 shrink-0">
                        <Button
                            type="button"
                            fullWidth
                            size="md"
                            disabled={disabled}
                            onClick={onAction}
                            className={`rounded-xl py-3 text-sm font-semibold shadow-xs flex items-center justify-center gap-2 ${actionStyle}`}
                        >
                            {buttonLabel}
                            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
                        </Button>
                    </div>
                </div>
            </article>
        );
    }

    // DISEÑO VERTICAL NORMAL (Cuando ver_fichas es true y se muestran las 3 columnas)
    return (
        <article
            onClick={!disabled ? onAction : undefined}
            className={`group relative flex h-full flex-col justify-between rounded-2xl border border-gray-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                !disabled ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
            } ${theme.hoverBorder}`}
        >
            <div>
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${theme.iconBg}`}>
                            <Icon className={`h-6 w-6 ${theme.iconColor}`} strokeWidth={2} />
                        </div>

                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-lg font-bold text-gray-900 group-hover:text-black">
                                    {title}
                                </h3>
                                {required && (
                                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                                        Obligatoria
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-gray-500 line-clamp-2">
                                {subtitle}
                            </p>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${badgeStyle}`}>
                            {clampedPct}%
                        </span>
                        <ChevronRight
                            className={`h-4 w-4 text-gray-400 transition-transform duration-200 group-hover:translate-x-0.5 ${theme.chevronHover}`}
                            strokeWidth={2.5}
                        />
                    </div>
                </div>

                <div className="mt-5">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                            className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
                            style={{ width: `${clampedPct}%` }}
                        />
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold ${statusTextColor}`}>
                            {statusLabel || (isPending ? 'Pendiente' : 'En progreso')}
                        </span>
                        {message && (
                            <span className="max-w-[56%] text-right text-xs leading-4 text-gray-500">
                                {message}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="my-6 flex flex-1 items-center justify-center">
                <div className="relative h-40 w-40 transition-transform duration-300 group-hover:scale-105 sm:h-44 sm:w-44">
                    <img
                        src={illustration}
                        alt={illustrationAlt || title}
                        className="h-full w-full rounded-full object-contain"
                    />
                </div>
            </div>

            <div onClick={(e) => e.stopPropagation()}>
                <Button
                    type="button"
                    fullWidth
                    size="md"
                    disabled={disabled}
                    onClick={onAction}
                    className={`rounded-xl py-2.5 text-sm font-semibold shadow-xs ${actionStyle}`}
                >
                    {buttonLabel}
                </Button>
            </div>
        </article>
    );
}

export default function Dashboard({ hijo, sectionCompletion = {}, onOpenFicha }) {
    const perfilPct = Number(sectionCompletion?.perfil ?? 0);
    const saludPct = Number(sectionCompletion?.salud ?? 0);
    const nutricionPct = Number(sectionCompletion?.nutricion ?? 0);
    const verFichas = Boolean(hijo?.ver_fichas);

    const hasEmergencyContact = hasCompleteEmergencyContact(
        normalizeContactosEmergencia(hijo)
    );

    const trackedSections = verFichas
        ? [perfilPct, saludPct, nutricionPct]
        : [perfilPct];

    const generalProgress = Math.round(
        trackedSections.reduce((sum, value) => sum + value, 0) / trackedSections.length
    );
    const fichasNeedingAttention = trackedSections.filter((value) => value < 100).length;

    const perfilStatus = getStatusMeta(perfilPct);
    const saludStatus = getStatusMeta(saludPct);
    const nutricionStatus = getStatusMeta(nutricionPct);

    const escolaridad = formatEscolaridad(hijo);

    const perfilMessage =
        perfilPct === 100
            ? 'Puedes revisar o actualizar.'
            : !hasEmergencyContact
                ? 'Falta el familiar de aviso.'
                : 'Revisa los campos pendientes.';

    const saludMessage =
        saludPct === 0
            ? 'Empieza cuando quieras.'
            : saludPct === 100
                ? 'Puedes revisar o actualizar.'
                : 'Revisa los campos pendientes.';

    const nutricionMessage =
        nutricionPct === 0
            ? 'Empieza cuando quieras.'
            : nutricionPct === 100
                ? 'Puedes revisar o actualizar.'
                : 'Revisa los campos pendientes.';

    return (
        <div className="vrx-dashboard min-h-[calc(100vh-4rem)] bg-[#fff1f2] py-8">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                {/* 1. Link Volver */}
                <Link
                    href="/"
                    className="group mb-6 inline-flex items-center gap-2 text-sm font-semibold text-brand transition-colors hover:text-brand-dark"
                >
                    <ArrowLeft
                        className="h-4 w-4 transition-transform group-hover:-translate-x-1"
                        strokeWidth={2.5}
                    />
                    Volver al panel familiar
                </Link>

                {/* 2. Header Unificado con Progreso General */}
                <div className="mb-8 flex flex-col justify-between gap-6 rounded-2xl border border-gray-200/80 bg-white p-6 shadow-xs sm:p-7 lg:flex-row lg:items-center">
                    <div className="flex items-start gap-4 sm:items-center sm:gap-5">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-red-100 bg-red-50/60 text-xl font-bold text-brand shadow-2xs sm:h-20 sm:w-20 sm:text-2xl">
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
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                                    Perfil de {hijo?.nombres || 'Mi Hijo'}
                                </h1>
                                {escolaridad && (
                                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                                        {escolaridad}
                                    </span>
                                )}
                            </div>
                            <p className="mt-1.5 text-sm text-gray-600 sm:text-base">
                                Mantén actualizada la información para un viaje seguro.
                            </p>
                        </div>
                    </div>

                    <div className="w-full shrink-0 rounded-xl border border-gray-100 bg-gray-50/80 p-4 lg:w-80">
                        <div className="mb-2 flex items-center justify-between">
                            <span className="text-sm font-semibold text-gray-700">
                                Progreso general
                            </span>
                            <span className="text-sm font-bold text-brand">
                                {generalProgress}%
                            </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
                            <div
                                className="h-full rounded-full bg-brand transition-all duration-500"
                                style={{ width: `${generalProgress}%` }}
                            />
                        </div>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                            <span
                                className={`h-2 w-2 rounded-full ${
                                    fichasNeedingAttention === 0
                                        ? 'bg-emerald-500'
                                        : 'bg-orange-500'
                                }`}
                            />
                            {fichasNeedingAttention === 0
                                ? 'Todas las fichas están completas.'
                                : `${fichasNeedingAttention} ${
                                      fichasNeedingAttention === 1
                                          ? 'ficha necesita'
                                          : 'fichas necesitan'
                                  } atención`}
                        </p>
                    </div>
                </div>

                {/* 3. Grilla Dinámica: Si ver_fichas es false, se muestra en formato horizontal amplio y centrado; si es true, muestra las 3 columnas */}
                <div className={`grid gap-6 ${verFichas ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 max-w-4xl mx-auto'}`}>
                    <FichaCard
                        variant="perfil"
                        title="Datos personales"
                        subtitle="Información personal y contactos de emergencia."
                        icon={UserRound}
                        percentage={perfilPct}
                        statusLabel={perfilStatus.label}
                        message={perfilMessage}
                        illustration="/imgs/datos_personales.png"
                        illustrationAlt="Datos personales"
                        buttonLabel={getActionLabel(perfilPct, 'perfil')}
                        onAction={() => onOpenFicha('perfil')}
                        isExpanded={!verFichas} // Se expande horizontalmente si es la única ficha activa
                    />

                    {verFichas && (
                        <>
                            <FichaCard
                                variant="salud"
                                title="Ficha médica"
                                subtitle="Salud, alergias y medicamentos."
                                icon={HeartPulse}
                                percentage={saludPct}
                                statusLabel={saludStatus.label}
                                message={saludMessage}
                                illustration="/imgs/ficha_medica.png"
                                illustrationAlt="Ficha médica"
                                buttonLabel={getActionLabel(saludPct, 'salud')}
                                onAction={() => onOpenFicha('salud')}
                            />

                            <FichaCard
                                variant="nutricion"
                                title="Ficha nutricional"
                                subtitle="Alimentación, preferencias y restricciones."
                                icon={Apple}
                                percentage={nutricionPct}
                                statusLabel={nutricionStatus.label}
                                message={nutricionMessage}
                                illustration="/imgs/ficha_nutricional.png"
                                illustrationAlt="Ficha nutricional"
                                buttonLabel={getActionLabel(nutricionPct, 'nutricion')}
                                onAction={() => onOpenFicha('nutricion')}
                            />
                        </>
                    )}
                </div>

                {/* 4. Banner Inferior de Seguridad */}
                <div className="mt-8 flex items-center justify-center gap-3 rounded-2xl border border-gray-200/70 bg-white px-5 py-4 text-center shadow-2xs">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50">
                        <ShieldCheck className="h-4 w-4 text-brand" strokeWidth={2.2} />
                    </div>
                    <p className="text-sm font-medium text-gray-600">
                        La información se reflejará en la{' '}
                        <span className="font-semibold text-gray-900">
                            pulsera de identificación
                        </span>{' '}
                        para un viaje seguro.
                    </p>
                </div>
            </div>
        </div>
    );
}
