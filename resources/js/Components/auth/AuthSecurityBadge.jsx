const ShieldCheckIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5 shrink-0 text-brand"
        aria-hidden="true"
    >
        <path
            d="M12 3 19 6v5c0 4.6-2.9 8.5-7 10-4.1-1.5-7-5.4-7-10V6l7-3Z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />

        <path
            d="m8.75 12 2.1 2.1 4.4-4.4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

// Icono de escudo con marca; el mensaje comunica confianza sin afirmar medidas técnicas falsas.
export default function AuthSecurityBadge({
    title,
    description,
    children = 'Tu información está segura con nosotros',
    className = '',
}) {
    const content = title ?? children;

    if (description) {
        return (
            <div
                className={`flex items-start gap-3 rounded-input border border-gray-200 bg-gray-50 px-4 py-3 ${className}`}
            >
                <ShieldCheckIcon />
                <div>
                    <p className="text-sm font-semibold text-gray-900">{content}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{description}</p>
                </div>
            </div>
        );
    }

    return (
        <div
            className={`flex items-center justify-center gap-2 rounded-input border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600 ${className}`}
        >
            <ShieldCheckIcon />
            <span>{content}</span>
        </div>
    );
}
