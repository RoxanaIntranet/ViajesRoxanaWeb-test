export default function InputLabel({
    value,
    className = '',
    children,
    ...props
}) {
    return (
        <label
            {...props}
            className={
                `block mb-2 text-lg font-semibold text-gray-800 ` +
                className
            }
        >
            {value ? value : children}
        </label>
    );
}
