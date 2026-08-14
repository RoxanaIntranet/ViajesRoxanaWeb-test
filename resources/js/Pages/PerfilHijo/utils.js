import { showSuccess, showToast } from '@/utils/swal';

export const FICHA_SCREENS = ['perfil', 'salud', 'nutricion'];

export const SCREEN_TITLES = {
    perfil: 'Datos personales',
    salud: 'Ficha médica',
    nutricion: 'Ficha nutricional',
};

export const SCREEN_HELPERS = {
    perfil: 'Mantén actualizada su información para un viaje seguro.',
    salud: 'Mantén actualizada la información médica necesaria para un viaje seguro.',
    nutricion: 'Mantén actualizada la información nutricional necesaria para un viaje seguro.',
};

export const SCREEN_PROGRESS_TONES = {
    perfil: {
        text: 'text-brand',
        bar: 'bg-brand',
    },
    salud: {
        text: 'text-emerald-600',
        bar: 'bg-emerald-500',
    },
    nutricion: {
        text: 'text-orange-500',
        bar: 'bg-orange-400',
    },
};

export function getFirstName(name) {
    if (!name) return '';
    return name.trim().split(/\s+/)[0];
}

export function formatMissingHint(missingItems) {
    const items = (missingItems || []).filter(Boolean);
    if (items.length === 0) return null;

    return {
        count: items.length,
        label: items[0],
    };
}

export function calculateAge(birthDate) {
    if (!birthDate) return '';

    const today = new Date();
    const birth = new Date(birthDate.includes('T') ? birthDate : `${birthDate}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return '';

    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age -= 1;
    }

    return `${age} ${age === 1 ? 'año' : 'años'}`;
}

export const GENEROS = [
    { value: 'masculino', label: 'Masculino' },
    { value: 'femenino', label: 'Femenino' },
    { value: 'otro', label: 'Otro' },
];

export const PAISES_ORIGEN = [
    'Perú',
    'Argentina',
    'Bolivia',
    'Brasil',
    'Chile',
    'Colombia',
    'Ecuador',
    'España',
    'Estados Unidos',
    'México',
    'Paraguay',
    'Uruguay',
    'Venezuela',
    'Otro',
];

const STATUS_STYLES = {
    red: {
        text: 'text-brand',
        bar: 'bg-brand',
        badge: 'bg-red-50 text-brand',
    },
    green: {
        text: 'text-emerald-600',
        bar: 'bg-emerald-500',
        badge: 'bg-emerald-50 text-emerald-700',
    },
    orange: {
        text: 'text-orange-500',
        bar: 'bg-orange-400',
        badge: 'bg-orange-50 text-orange-600',
    },
};

export function getInitials(name) {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

export function maskDocumentNumber(documentNumber) {
    if (!documentNumber) return '';
    const value = String(documentNumber).trim();

    if (value.length <= 4) {
        return value;
    }

    const firstTwo = value.slice(0, 2);
    const lastTwo = value.slice(-2);
    return `${firstTwo}${'x'.repeat(Math.max(value.length - 4, 1))}${lastTwo}`;
}

export function getSectionCompletion(hijo, saludFicha, nutricionFicha) {
    return {
        perfil: Number(hijo?.porcentaje_perfil ?? 0),
        salud: Number(saludFicha?.porcentaje_salud ?? 0),
        nutricion: Number(nutricionFicha?.porcentaje_nutricion ?? 0),
    };
}

export function getStatusMeta(percentage) {
    if (percentage === 0) {
        return { label: 'Pendiente', tone: 'orange' };
    }
    if (percentage >= 95 && percentage < 100) {
        return { label: 'Casi completo', tone: 'red' };
    }
    if (percentage === 100) {
        return { label: 'Completo', tone: 'green' };
    }
    return { label: 'En progreso', tone: 'green' };
}

export function getActionLabel(percentage, variant) {
    if (variant === 'perfil') {
        if (percentage === 0) return 'Completar datos';
        if (percentage === 100) return 'Ver datos';
        return 'Completar datos';
    }

    if (percentage === 0) return 'Comenzar ficha';
    if (percentage === 100) return 'Ver ficha';
    return 'Continuar ficha';
}

export function getStatusStyles(tone) {
    return STATUS_STYLES[tone] ?? STATUS_STYLES.red;
}

export function notifySuccess(title, text) {
    return showSuccess(title, text);
}

export function notifyError(title, text) {
    return showToast(title, 'error', 'top-end', text);
}

export function notifyWarning(title, text) {
    return showToast(title, 'warning', 'top-end', text);
}

export function notifyPerfilSaved() {
    return notifySuccess(
        '¡Cambios guardados!',
        'La información del alumno se ha actualizado correctamente.'
    );
}

export function notifyFichaSaludSaved() {
    return notifySuccess(
        '¡Ficha médica actualizada!',
        'Los datos de salud se han guardado correctamente.'
    );
}

export function notifyFichaNutricionSaved() {
    return notifySuccess(
        '¡Ficha nutricional actualizada!',
        'Tus restricciones alimentarias se han guardado correctamente.'
    );
}

export function notifySaveFailed() {
    return notifyError(
        'No se pudieron guardar los cambios',
        'Revisa los campos obligatorios e inténtalo de nuevo.'
    );
}

export function hasFormError(errors, keys) {
    return keys.some((key) =>
        Object.keys(errors || {}).some((errorKey) => errorKey === key || errorKey.startsWith(`${key}.`))
    );
}
