import { ShieldCheck } from 'lucide-react';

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
                <ShieldCheck className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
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
            <ShieldCheck className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <span>{content}</span>
        </div>
    );
}
