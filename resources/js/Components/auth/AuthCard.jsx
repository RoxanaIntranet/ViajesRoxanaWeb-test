export default function AuthCard({
    children,
    className = '',
    padding = 'default',
    ...props
}) {
    const paddings = {
        default: 'px-8 py-10 sm:px-10',
        compact: 'px-6 py-8 sm:px-10 sm:py-10',
    };

    return (
        <div
            {...props}
            className={`rounded-auth bg-white shadow-auth-card ${paddings[padding]} ${className}`}
        >
            {children}
        </div>
    );
}
