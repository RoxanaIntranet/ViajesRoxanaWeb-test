import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Info, Lock, Save } from 'lucide-react';
import { Button, Checkbox, FormError, Input, Label, Select } from '@/Components/ui';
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
            <Label htmlFor={htmlFor}>
                {label}
                {optional && (
                    <span className="ml-1 text-lg font-medium text-gray-500">(opcional)</span>
                )}
                {info && <InfoHint text={info} />}
            </Label>
            {children}
            {hint && <p className="mt-1 text-lg leading-relaxed text-gray-700">{hint}</p>}
            <FormError message={error} />
        </div>
    );
}

export function FormInput({ className = '', ...props }) {
    return <Input className={`min-h-[52px] text-base ${className}`} {...props} />;
}

/** Código de país + número local, igual que el registro. WhatsApp necesita ambos. */
export function PhoneWithCountryInput({
    id,
    countryCode = '51',
    phone = '',
    onChange,
    placeholder = '987 654 321',
    countryLabel = 'Código de país',
    ...inputProps
}) {
    const countryId = `${id}-country`;

    return (
        <div className="flex gap-2">
            <div className="relative w-[5.5rem] shrink-0">
                <select
                    id={countryId}
                    aria-label={countryLabel}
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
                    className="pointer-events-none flex min-h-[52px] items-center justify-between gap-0.5 rounded-input bg-surface-input py-3 pl-3 pr-1.5 text-base text-gray-900 ring-1 ring-transparent transition-colors duration-200 peer-focus:ring-2 peer-focus:ring-red-500"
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
                {...inputProps}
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

export function FormSelect({ children, className = '', ...props }) {
    return (
        <div className="relative">
            <Select className={`min-h-[52px] appearance-none pr-10 text-base ${className}`} {...props}>
                {children}
            </Select>
            <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500"
                strokeWidth={2}
                aria-hidden
            />
        </div>
    );
}

export function SectionCard({ title, description, icon: Icon, children }) {
    return (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100 sm:p-6">
            <div className="mb-5 flex items-start gap-3">
                {Icon && (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-brand">
                        <Icon className="h-5 w-5" strokeWidth={2} />
                    </span>
                )}
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                    {description && (
                        <p className="mt-1 text-base leading-relaxed text-gray-600">{description}</p>
                    )}
                </div>
            </div>
            <div className="space-y-5">{children}</div>
        </section>
    );
}

export function IdentitySummary({ name, document, birthDate, initials }) {
    const meta = [document, birthDate].filter(Boolean).join('  ·  ');

    return (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            <div className="flex items-center gap-4 bg-gradient-to-br from-brand to-brand-dark px-5 py-5 text-white">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-lg font-bold tracking-wide">
                    {initials}
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/80">
                        Datos del estudiante
                    </p>
                    <h3 className="truncate text-xl font-bold">{name}</h3>
                    {meta && <p className="mt-1 text-sm text-white/90">{meta}</p>}
                </div>
            </div>
            <p className="px-5 py-3 text-sm leading-relaxed text-gray-600">
                Si el nombre o el documento no coinciden, escríbenos por WhatsApp.
            </p>
        </section>
    );
}

export function FormTextarea({ className = '', ...props }) {
    return (
        <textarea
            className={`min-h-[52px] w-full rounded-input border border-transparent bg-surface-input px-4 py-3 text-base text-gray-900 placeholder-gray-500 transition-colors duration-200 focus:border-red-500 focus:ring-2 focus:ring-red-500 ${className}`}
            {...props}
        />
    );
}

export function YesNoToggle({ question, value, onChange, name, hint }) {
    return (
        <fieldset
            id={name}
            tabIndex={-1}
            className="rounded-input focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
            <legend className="mb-2 text-lg font-semibold text-gray-800">{question}</legend>
            {hint && <p className="mb-2 text-lg leading-relaxed text-gray-700">{hint}</p>}
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={question}>
                {['Sí', 'No'].map((option) => {
                    const selected = value === option;
                    const optionId = name ? `${name}-${option}` : undefined;

                    return (
                        <label
                            key={option}
                            htmlFor={optionId}
                            className={`flex min-h-[52px] cursor-pointer items-center justify-center rounded-input border px-4 py-3 text-base font-semibold transition-colors ${
                                selected
                                    ? 'border-brand bg-red-50 text-brand'
                                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            <input
                                id={optionId}
                                type="radio"
                                name={name}
                                value={option}
                                checked={selected}
                                onChange={() => onChange(option)}
                                className="sr-only"
                            />
                            {option}
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

export function ChoiceChips({ id, name, value, onChange, options = [], className = 'grid-cols-2', buttonClassName = '' }) {
    return (
        <div id={id} className={`grid gap-2 ${className}`}>
            {options.map((option) => {
                const optionValue = option.value ?? option;
                const optionLabel = option.label ?? option;
                const selected = value === optionValue;

                return (
                    <button
                        key={optionValue}
                        type="button"
                        name={name}
                        aria-pressed={selected}
                        onClick={() => onChange(optionValue)}
                        className={`min-h-[52px] rounded-input border px-4 py-3 text-base font-semibold transition-colors ${buttonClassName} ${
                            selected
                                ? 'border-brand bg-red-50 text-brand'
                                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                    >
                        {optionLabel}
                    </button>
                );
            })}
        </div>
    );
}

export function FormCheckbox({ id, name, checked, onChange, children }) {
    return (
        <label htmlFor={id} className="flex min-h-[52px] cursor-pointer items-center gap-3 py-1">
            <Checkbox
                id={id}
                name={name}
                checked={checked}
                onChange={onChange}
                className="mt-0.5 h-5 w-5 shrink-0"
            />
            <span className="text-lg font-medium text-gray-800">{children}</span>
        </label>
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

export function FormFooter({
    processing = false,
    submitLabel = 'Guardar cambios',
    loadingText,
    fullWidth = false,
    sticky = false,
    hint = null,
    showIcon = true,
}) {
    const button = (
        <Button
            type="submit"
            loading={processing}
            loadingText={loadingText}
            fullWidth={fullWidth}
            className={`min-h-[52px] gap-2 rounded-xl px-6 py-3 text-base ${fullWidth ? '' : 'shrink-0'}`}
        >
            {showIcon && <Save className="h-4 w-4" strokeWidth={2} />}
            {submitLabel}
        </Button>
    );

    if (sticky) {
        return (
            <>
                <div className="h-28" aria-hidden />
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-100 bg-white/95 px-4 pt-3 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-sm pb-[max(5.5rem,calc(env(safe-area-inset-bottom)+2rem))]">
                    <div className="mx-auto w-full max-w-xl">
                        {hint && <p className="mb-2 text-base font-medium text-gray-700">{hint}</p>}
                        {button}
                    </div>
                </div>
            </>
        );
    }

    return (
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {hint && <p className="text-base font-medium text-gray-700">{hint}</p>}
            {button}
        </div>
    );
}
