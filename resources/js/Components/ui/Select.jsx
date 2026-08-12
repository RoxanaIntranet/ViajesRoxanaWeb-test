import { forwardRef } from 'react';

const selectClasses =
    'w-full py-3 bg-surface-input border border-transparent rounded-input focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900';

export default forwardRef(function Select({ className = '', leftIcon, children, ...props }, ref) {
    const padding = leftIcon ? 'pl-10 pr-4' : 'px-4';

    return (
        <div className="relative w-full">
            {leftIcon && (
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-3 text-gray-400">
                    {leftIcon}
                </div>
            )}
            <select ref={ref} className={`${selectClasses} ${padding} ${className}`} {...props}>
                {children}
            </select>
        </div>
    );
});
