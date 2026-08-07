export default function Checkbox({ className = '', ...props }) {
    return (
        <input
            {...props}
            type="checkbox"
            className={`h-4 w-4 rounded border-gray-300 text-brand focus:ring-red-500 ${className}`}
        />
    );
}
