export default function AuthSectionDivider({ className = '', label }) {
    // label="o" en login: separador tipográfico. Sin label: línea con círculo (recuperar contraseña).
    if (label) {
        return (
            <div className={`my-2 flex items-center gap-3 ${className}`} role="separator">
                <span className="h-px flex-1 bg-gray-200" aria-hidden="true" />
                <span className="text-sm font-semibold text-brand">{label}</span>
                <span className="h-px flex-1 bg-gray-200" aria-hidden="true" />
            </div>
        );
    }

    return (
        <div className={`relative my-6 ${className}`}>
            <div className="border-t border-gray-200" />
            <div
                className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gray-200 bg-white"
                aria-hidden="true"
            />
        </div>
    );
}
