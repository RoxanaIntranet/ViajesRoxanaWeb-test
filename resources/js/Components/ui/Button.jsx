function LoadingSpinner() {
    return (
        <svg
            className="-ml-1 mr-3 h-5 w-5 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden
        >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
        </svg>
    );
}

export default function Button({
    type = 'button',
    className = '',
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    loadingText,
    uppercase = false,
    disabled,
    children,
    ...props
}) {
    const baseClasses =
        'inline-flex items-center justify-center font-medium transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';

    const variants = {
        primary:
            'bg-brand hover:bg-brand-dark focus:ring-4 focus:ring-red-200 text-white rounded-input',
        secondary:
            'bg-gray-400 hover:bg-gray-500 focus:ring-2 focus:ring-gray-400 text-white rounded-input',
        outline:
            'bg-white border border-red-200 text-brand-dark hover:bg-red-50 hover:border-red-300 focus:ring-2 focus:ring-red-500 rounded-input',
        ghost:
            'bg-transparent text-brand-dark hover:bg-red-50 focus:ring-2 focus:ring-red-500 rounded-input',
        danger:
            'bg-red-600 hover:bg-red-700 focus:ring-2 focus:ring-red-500 text-white rounded-input',
    };

    const sizes = {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-8 py-3 text-sm font-semibold',
        lg: 'py-3.5 px-4 text-base font-bold',
    };

    const widthClass = fullWidth ? 'w-full' : '';
    const uppercaseClass = uppercase ? 'uppercase tracking-wide' : '';

    return (
        <button
            {...props}
            type={type}
            disabled={disabled || loading}
            className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${widthClass} ${uppercaseClass} ${className}`}
        >
            {loading ? (
                <>
                    <LoadingSpinner />
                    {loadingText ?? children}
                </>
            ) : (
                children
            )}
        </button>
    );
}
