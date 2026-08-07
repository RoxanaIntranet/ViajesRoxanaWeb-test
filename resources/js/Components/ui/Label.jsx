export default function Label({
    htmlFor,
    value,
    required = false,
    className = '',
    children,
    ...props
}) {
    return (
        <label
            {...props}
            htmlFor={htmlFor}
            className={`block text-xs font-medium text-gray-600 mb-1.5 ${className}`}
        >
            {value ?? children}
            {required && <span className="text-brand-dark">*</span>}
        </label>
    );
}
