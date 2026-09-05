import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Info, Lock, Save } from 'lucide-react';
import { Button, FormError, Input, Label, Select } from '@/Components/ui';
import { formatDateSafe } from '@/utils/dateUtils';
import { COUNTRY_CODES, resolveCountryCode, resolvePhoneAutofill } from '@/utils/phoneCountry';

function InfoHint({ text }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const close = (event) => {
            if (ref.current && !ref.current.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', close);
        document.addEventListener('touchstart', close);

        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('touchstart', close);
        };
    }, [open]);

    return (
        <span ref={ref} className="relative ml-1 inline-flex align-middle">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className="inline-flex rounded-sm text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                aria-label="Más información"
                aria-expanded={open}
            >
                <Info className="h-3.5 w-3.5" strokeWidth={2.25} />
            </button>
            {open && (
                <span
                    role="tooltip"
                    className="absolute left-1/2 top-full z-20 mt-1.5 w-max max-w-[min(12rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-gray-100 bg-white px-2.5 py-2 text-xs font-normal normal-case text-gray-600 shadow-md"
                >
                    {text}
                </span>
            )}
        </span>
    );
}

export function Field({ label, htmlFor, hint, optional = false, info, error, className = '', children }) {
    return (
        <div className={className}>
            <Label htmlFor={htmlFor} className="mb-1.5 text-sm font-semibold text-gray-800">
                {label}
                {optional && (
                    <span className="ml-1 text-xs font-medium text-gray-400">• Opcional</span>
                )}
                {info && <InfoHint text={info} />}
            </Label>
            {children}
            {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
            <FormError message={error} />
        </div>
    );
}

export function FormInput(props) {
    return <Input {...props} />;
}

/** Código de país + número local, igual que el registro. WhatsApp necesita ambos. */
export function PhoneWithCountryInput({
    id,
    countryCode = '51',
    phone = '',
    onChange,
    placeholder = 'teléfono',
}) {
    const countryId = `${id}-country`;

    return (
        <div className="flex gap-2">
            <div className="relative w-[5.5rem] shrink-0">
                <select
                    id={countryId}
                    aria-label="Código de país"
                    value={countryCode}
                    onChange={(e) =>
                        onChange({
                            telefono_country_code: resolveCountryCode(e.target.value, countryCode),
                            telefono: phone,
                        })
                    }
                    className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                >
                    {COUNTRY_CODES.map((country) => (
                        <option key={country.code} value={country.code}>
                            {country.label}
                        </option>
                    ))}
                </select>
                <div
                    className="pointer-events-none flex items-center justify-between gap-0.5 rounded-input bg-surface-input py-3 pl-3 pr-1.5 text-sm text-gray-900 ring-1 ring-transparent transition-colors duration-200 peer-focus:ring-2 peer-focus:ring-red-500"
                    aria-hidden
                >
                    <span>+{countryCode}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-500" aria-hidden="true" />
                </div>
            </div>
            <FormInput
                id={id}
                type="tel"
                inputMode="numeric"
                maxLength={15}
                autoComplete="tel-national"
                placeholder={placeholder}
                value={phone}
                onChange={(e) => {
                    const resolved = resolvePhoneAutofill(e.target.value, countryCode);
                    onChange({
                        telefono_country_code: resolved.countryCode,
                        telefono: resolved.phone,
                    });
                }}
                wrapperClassName="min-w-0 flex-1"
            />
        </div>
    );
}

export function LockedInput(props) {
    return (
        <FormInput
            disabled
            rightElement={<Lock className="h-4 w-4 text-gray-400" strokeWidth={2} />}
            className="cursor-not-allowed text-gray-700"
            {...props}
        />
    );
}

export function FormSelect({ children, ...props }) {
    return <Select {...props}>{children}</Select>;
}

export function FormTextarea({ className = '', ...props }) {
    return (
        <textarea
            className={`w-full rounded-input border border-transparent bg-surface-input px-4 py-3 text-gray-900 placeholder-gray-500 transition-colors duration-200 focus:border-red-500 focus:ring-2 focus:ring-red-500 ${className}`}
            {...props}
        />
    );
}

export function YesNoToggle({ question, value, onChange, name }) {
    return (
        <div>
            <p className="mb-2 text-sm font-semibold text-gray-800">{question}</p>
            <div className="grid grid-cols-2 gap-2">
                {['Sí', 'No'].map((option) => {
                    const selected = value === option;

                    return (
                        <button
                            key={option}
                            type="button"
                            name={name}
                            onClick={() => onChange(option)}
                            className={`rounded-input border px-4 py-2.5 text-sm font-semibold transition-colors ${
                                selected
                                    ? 'border-brand bg-red-50 text-brand'
                                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            {option}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function SwitchToggle({ checked, onChange, label, name, disabled = false }) {
    return (
        <button
            type="button"
            role="switch"
            name={name}
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={onChange}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                checked ? 'bg-emerald-500' : 'bg-gray-300'
            } ${disabled ? 'cursor-not-allowed opacity-90' : ''}`}
        >
            <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    checked ? 'translate-x-5' : 'translate-x-0.5'
                }`}
            />
        </button>
    );
}

export function FormCard({ children }) {
    return (
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
            {children}
        </div>
    );
}

export function FormFooter({ updatedAt, processing = false }) {
    const formattedDate = updatedAt
        ? formatDateSafe(String(updatedAt).slice(0, 10), 'es-PE')
        : null;

    return (
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-xs text-gray-400">
                {formattedDate ? `Última actualización: ${formattedDate}` : 'Aún no hay cambios guardados'}
            </p>

            {/* <div className="flex items-start gap-2 rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-gray-500 lg:max-w-md">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" strokeWidth={2} />
                <span>
                    Tu información está protegida y será utilizada únicamente para la seguridad del estudiante durante el viaje.
                </span>
            </div> */}

            <Button type="submit" loading={processing} className="shrink-0 gap-2 rounded-xl px-6 py-3">
                <Save className="h-4 w-4" strokeWidth={2} />
                Guardar cambios
            </Button>
        </div>
    );
}
