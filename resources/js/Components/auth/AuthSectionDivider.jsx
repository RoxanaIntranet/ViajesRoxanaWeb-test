export default function AuthSectionDivider({ className = '' }) {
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
