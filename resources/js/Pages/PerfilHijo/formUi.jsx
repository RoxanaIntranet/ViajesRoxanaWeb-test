import { Info, Lock, Save } from 'lucide-react';
import { Button, FormError, Input, Label, Select } from '@/Components/ui';
import { formatDateSafe } from '@/utils/dateUtils';

export function Field({ label, htmlFor, hint, optional = false, info, error, className = '', children }) {
    return (
        <div className={className}>
            <Label htmlFor={htmlFor} className="mb-1.5 text-sm font-semibold text-gray-800">
                {label}
                {optional && (
                    <span className="ml-1 text-xs font-medium text-gray-400">• Opcional</span>
                )}
                {info && (
                    <span title={info} className="ml-1 inline-flex align-middle text-brand">
                        <Info className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </span>
                )}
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
