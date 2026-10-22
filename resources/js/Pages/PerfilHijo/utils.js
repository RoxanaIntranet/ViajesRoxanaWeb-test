import { showToast } from '@/utils/swal';
import { formatPhoneDisplay, splitStoredPhone, toE164 } from '@/utils/phoneCountry';

export const FICHA_SCREENS = ['perfil', 'emergencia', 'salud', 'nutricion'];

export const SCREEN_TITLES = {
    perfil: 'Datos',
    salud: 'Ficha médica',
    nutricion: 'Ficha nutricional',
};

export const SCREEN_HELPERS = {
    perfil: 'Actualice sus datos',
    salud: 'El doctor del viaje usa estos datos si el estudiante se siente mal.',
    nutricion: 'Nos ayudará a considerar sus necesidades de alimentación.',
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
        bar: 'bg-orange-500',
    },
};

export function getFirstName(name) {
    if (!name) return '';
    return name.trim().split(/\s+/)[0];
}

/** Encabezado tipo "Colegio Pío XV • 5to A" con lo que venga de la pre-inscripción. */
export function formatEscolaridad(hijo) {
    const grupo = String(hijo?.grupo || '').trim();
    const gradoSeccion = [hijo?.grado, hijo?.seccion].filter(Boolean).join(' ').trim();

    return [grupo, gradoSeccion].filter(Boolean).join(' • ');
}

export function formatMissingHint(missingItems) {
    const items = (missingItems || []).filter(Boolean);
    if (items.length === 0) return null;

    return {
        count: items.length,
        label: items[0],
    };
}

/** Baja hasta el campo que falta y lo deja listo para completar. */
export function scrollToField(id) {
    if (!id) return;

    requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (!el) return;

        el.scrollIntoView({ behavior: 'smooth', block: 'center' });

        const focusable = el.matches('input, select, textarea, fieldset')
            ? el
            : el.querySelector('input:not([type="hidden"]), select, textarea');

        try {
            focusable?.focus({ preventScroll: true });
        } catch {
            focusable?.focus();
        }
    });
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

export const PARENTESCOS_CONTACTO = [
    'Padre',
    'Madre',
    'Apoderado',
    'Tutor(a)',
    'Abuelo(a)',
    'Tío(a)',
    'Hermano(a)',
    'Otros',
];

export const PARENTESCOS_CONTACTO_EXTRA = [
    'Abuelo(a)',
    'Tío(a)',
    'Hermano(a)',
    'Otros',
];

export const PARENTESCO_CHIP_LABELS = {
    'Padre': 'Padre',
    'Madre': 'Madre',
    'Apoderado': 'Apoderado',
    'Tutor(a)': 'Tutor/a',
    'Abuelo(a)': 'Abuelo/a',
    'Tío(a)': 'Tío/a',
    'Hermano(a)': 'Hermano/a',
    'Otros': 'Otro',
};

export function parentescoChipOptions(currentValue = '') {
    const options = PARENTESCOS_CONTACTO_EXTRA.map((value) => ({
        value,
        label: PARENTESCO_CHIP_LABELS[value] || value,
    }));

    if (currentValue && !PARENTESCOS_CONTACTO_EXTRA.includes(currentValue)) {
        options.push({
            value: currentValue,
            label: PARENTESCO_CHIP_LABELS[currentValue] || currentValue,
        });
    }

    return options;
}

export const MAX_CONTACTOS_EMERGENCIA = 5;

export function normalizeTelefono(telefono) {
    return String(telefono || '').replace(/\D+/g, '');
}

export function telefonoCoincide(telefonoA, telefonoB, countryA = '', countryB = '') {
    const a = toE164(telefonoA, countryA);
    const b = toE164(telefonoB, countryB);
    return a !== '' && a === b;
}

export function emptyContactoEmergencia(esPrincipal = false, defaults = {}) {
    const localDigits = String(defaults.telefono || '').replace(/\D/g, '');
    const countryCode = String(defaults.telefono_country_code || '').replace(/\D/g, '');
    // Si el formulario ya mandó código + local (9 dígitos), no reinterpretar como Perú.
    const yaSeparado = countryCode !== ''
        && localDigits.length >= 6
        && localDigits.length <= 15
        && !localDigits.startsWith(countryCode);
    const split = yaSeparado
        ? { countryCode, phone: localDigits }
        : splitStoredPhone(defaults.telefono, countryCode || '51');

    return {
        id: defaults.id ?? null,
        nombre: defaults.nombre || '',
        parentesco: defaults.parentesco || '',
        telefono: split.phone,
        telefono_country_code: split.countryCode,
        recibe_notificaciones: defaults.recibe_notificaciones !== false,
        es_principal: esPrincipal,
    };
}

export { formatPhoneDisplay };

export function normalizeContactosEmergencia(hijo) {
    const contactos = Array.isArray(hijo?.contactos_emergencia) ? hijo.contactos_emergencia : [];

    if (contactos.length > 0) {
        return contactos
            .slice(0, MAX_CONTACTOS_EMERGENCIA)
            .map((contacto, index) => emptyContactoEmergencia(index === 0 || Boolean(contacto.es_principal), contacto));
    }

    const telefonoPadre = hijo?.padre?.phone;
    const numeros = Array.isArray(hijo?.nums_emergencia)
        ? hijo.nums_emergencia.filter((numero) => {
            const valor = numero && String(numero).trim();
            return valor && !telefonoCoincide(valor, telefonoPadre);
        })
        : [];

    const fromNums = numeros.slice(0, MAX_CONTACTOS_EMERGENCIA).map((telefono, index) => emptyContactoEmergencia(index === 0, {
        telefono,
        recibe_notificaciones: true,
    }));

    if (fromNums.length > 0) {
        return fromNums;
    }

    return [emptyContactoEmergencia(false, { recibe_notificaciones: true })];
}

export function hasCompleteEmergencyContact(contactos) {
    return (contactos || []).some((contacto) => {
        const nombre = String(contacto?.nombre || '').trim();
        const telefono = String(contacto?.telefono || '').trim();
        return nombre !== '' && telefono !== '';
    });
}

export function countNotificacionesActivas(contactos) {
    return (contactos || []).filter((contacto) => contacto?.recibe_notificaciones !== false).length;
}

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
        bar: 'bg-orange-500',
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
        if (percentage === 100) return 'Ver datos de mi hijo(a)';
        return 'Completar datos';
    }

    if (percentage === 0) return 'Comenzar ficha';
    if (percentage === 100) return 'Ver ficha';
    return 'Continuar ficha';
}

export function getStatusStyles(tone) {
    return STATUS_STYLES[tone] ?? STATUS_STYLES.red;
}

export function notifyError(title, text) {
    return showToast(title, 'error', 'top-end', text);
}

export function notifyMissingField(id, title, text) {
    notifyError(title, text);
    scrollToField(id);
}

export function notifyWarning(title, text) {
    return showToast(title, 'warning', 'top-end', text);
}

/** Textos del toast al guardar cada ficha. Welcome los muestra al terminar las 3; el perfil, si aún falta alguna. */
export const FICHA_TOASTS = {
    datos_personales: {
        title: 'Datos del estudiante guardados',
        text: '',
    },
    perfil: {
        title: 'Listo. Ya tienes el familiar de aviso.',
        text: '',
    },
    salud: {
        title: 'Ficha médica guardada',
        text: 'El doctor ya puede ver estos datos.',
    },
    nutricion: {
        title: 'Ficha nutricional guardada',
        text: 'El equipo ya sabe qué puede comer.',
    },
};

export function notifySaveFailed() {
    return notifyError(
        'No se pudieron guardar los cambios',
        'Revise los campos obligatorios e inténtelo de nuevo.'
    );
}

export function hasFormError(errors, keys) {
    return keys.some((key) =>
        Object.keys(errors || {}).some((errorKey) => errorKey === key || errorKey.startsWith(`${key}.`))
    );
}
