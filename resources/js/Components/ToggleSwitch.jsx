import InputLabel from '@/Components/InputLabel';

export default function ToggleSwitch({
    checked = false,
    onChange,
    disabled = false,
    id,
    label = 'Estado',
    activeLabel = 'Activo',
    inactiveLabel = 'Inactivo',
    showLabel = true,
    showStatusText = true,
    className = '',
}) {
    const handleToggle = () => {
        if (!disabled && onChange) {
            onChange(!checked);
        }
    };

    return (
        <div className={className}>
            {showLabel && label && (
                <InputLabel htmlFor={id} value={label} className="mb-1 text-xs" />
            )}
            <div className={`flex items-center gap-2 ${showLabel ? 'h-[38px]' : ''}`}>
                <button
                    type="button"
                    role="switch"
                    id={id}
                    aria-checked={checked}
                    aria-label={checked ? activeLabel : inactiveLabel}
                    disabled={disabled}
                    onClick={handleToggle}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                        checked ? 'bg-red-600' : 'bg-gray-300'
                    }`}
                >
                    <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                            checked ? 'translate-x-5' : 'translate-x-0'
                        }`}
                    />
                </button>
                {showStatusText && (
                    <span
                        className={`text-xs font-medium whitespace-nowrap ${
                            checked ? 'text-green-700' : 'text-gray-500'
                        }`}
                    >
                        {checked ? activeLabel : inactiveLabel}
                    </span>
                )}
            </div>
        </div>
    );
}
