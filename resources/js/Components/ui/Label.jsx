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
            className={`block mb-2 text-lg font-semibold text-gray-800 ${className}`}
        >
            {value ?? children}
            {required && <span className="text-brand-dark">*</span>}
        </label>
    );
}
