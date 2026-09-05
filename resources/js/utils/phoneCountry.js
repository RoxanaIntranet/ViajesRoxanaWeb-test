export const COUNTRY_CODES = [
    { code: '51', label: 'Perú (+51)' },
    { code: '57', label: 'Colombia (+57)' },
    { code: '593', label: 'Ecuador (+593)' },
    { code: '591', label: 'Bolivia (+591)' },
    { code: '56', label: 'Chile (+56)' },
    { code: '54', label: 'Argentina (+54)' },
    { code: '52', label: 'México (+52)' },
    { code: '58', label: 'Venezuela (+58)' },
    { code: '595', label: 'Paraguay (+595)' },
    { code: '598', label: 'Uruguay (+598)' },
    { code: '506', label: 'Costa Rica (+506)' },
    { code: '507', label: 'Panamá (+507)' },
    { code: '1', label: 'EE.UU. / Canadá (+1)' },
    { code: '34', label: 'España (+34)' },
    { code: '55', label: 'Brasil (+55)' },
];

// Códigos más largos primero: 593 no debe confundirse con 59, ni 51 con 5.
export const COUNTRY_CODES_BY_LENGTH = [...COUNTRY_CODES].sort(
    (a, b) => b.code.length - a.code.length
);

export function resolveCountryCode(rawValue, fallback = '51') {
    const value = String(rawValue ?? '').trim();
    if (!value) {
        return fallback;
    }

    const exact = COUNTRY_CODES.find((country) => country.code === value);
    if (exact) {
        return exact.code;
    }

    const fromLabel = COUNTRY_CODES.find(
        (country) => country.label.toLowerCase() === value.toLowerCase()
    );
    if (fromLabel) {
        return fromLabel.code;
    }

    for (const country of COUNTRY_CODES_BY_LENGTH) {
        if (value.includes(`(+${country.code})`) || value.includes(`+${country.code}`)) {
            return country.code;
        }
    }

    const digits = value.replace(/\D/g, '');
    const byDigits = COUNTRY_CODES.find((country) => country.code === digits);
    if (byDigits) {
        return byDigits.code;
    }

    return /^\d{1,4}$/.test(digits) ? digits : fallback;
}

export function resolvePhoneAutofill(rawPhone, currentCountryCode) {
    const raw = String(rawPhone ?? '').trim();
    const digits = raw.replace(/\D/g, '');
    const looksInternational = raw.startsWith('+') || raw.includes('(+');

    if (looksInternational && digits.length > 0) {
        for (const country of COUNTRY_CODES_BY_LENGTH) {
            if (digits.startsWith(country.code) && digits.length > country.code.length) {
                return {
                    countryCode: country.code,
                    phone: digits.slice(country.code.length).slice(0, 15),
                };
            }
        }
    }

    return {
        countryCode: currentCountryCode,
        phone: digits.slice(0, 15),
    };
}

/**
 * Separa un número guardado (ej. 51987654321 o 987654321) en código + local.
 * Los de 9 dígitos se tratan como Perú, igual que WhatsAppService.
 */
export function splitStoredPhone(rawPhone, fallbackCountry = '51') {
    const digits = String(rawPhone ?? '').replace(/\D/g, '');

    if (!digits) {
        return { countryCode: fallbackCountry, phone: '' };
    }

    if (digits.length === 9) {
        return { countryCode: '51', phone: digits };
    }

    for (const country of COUNTRY_CODES_BY_LENGTH) {
        if (digits.startsWith(country.code) && digits.length > country.code.length) {
            return {
                countryCode: country.code,
                phone: digits.slice(country.code.length).slice(0, 15),
            };
        }
    }

    return { countryCode: fallbackCountry, phone: digits.slice(0, 15) };
}

/** Mismo criterio que WhatsAppService::formatPhoneE164: 9 dígitos → Perú. */
export function toE164(phone, countryCode = '') {
    const local = String(phone || '').replace(/\D/g, '');
    if (!local) {
        return '';
    }

    const code = String(countryCode || '').replace(/\D/g, '');
    const combined = code && !local.startsWith(code) ? `${code}${local}` : local;

    return combined.length === 9 ? `51${combined}` : combined;
}

export function formatPhoneDisplay(rawPhone, countryCode = '') {
    const e164 = toE164(rawPhone, countryCode);
    if (!e164) {
        return '';
    }

    const split = splitStoredPhone(e164);
    return split.phone ? `+${split.countryCode} ${split.phone}` : '';
}
