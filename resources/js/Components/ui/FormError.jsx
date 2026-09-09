export default function FormError({ message, className = '', ...props }) {
    if (!message) return null;

    return (
        <p
            {...props}
            className={`mt-1 text-base text-red-600 ${className}`}
            role="alert"
        >
            {message}
        </p>
    );
}
