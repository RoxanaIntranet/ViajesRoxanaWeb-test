import { forwardRef } from 'react';

const selectClasses =
    'w-full px-4 py-3 bg-surface-input border border-transparent rounded-input focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900';

export default forwardRef(function Select({ className = '', children, ...props }, ref) {
    return (
        <select ref={ref} className={`${selectClasses} ${className}`} {...props}>
            {children}
        </select>
    );
});
