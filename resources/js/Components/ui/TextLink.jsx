import { Link } from '@inertiajs/react';

export default function TextLink({ href, className = '', children, ...props }) {
    return (
        <Link
            href={href}
            className={`text-brand-dark font-bold hover:text-red-700 hover:underline transition-colors duration-200 ${className}`}
            {...props}
        >
            {children}
        </Link>
    );
}
