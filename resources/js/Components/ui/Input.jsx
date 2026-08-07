import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const inputClasses =
    'w-full py-3 bg-surface-input border border-transparent rounded-input focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500';

export default forwardRef(function Input(
    {
        className = '',
        wrapperClassName = '',
        isFocused = false,
        leftIcon,
        rightElement,
        ...props
    },
    ref,
) {
    const localRef = useRef(null);
    const paddingLeft = leftIcon ? 'pl-10 pr-4' : 'px-4';
    const paddingRight = rightElement ? 'pr-12' : '';

    useImperativeHandle(ref, () => localRef.current);

    useEffect(() => {
        if (isFocused) {
            localRef.current?.focus();
        }
    }, [isFocused]);

    return (
        <div className={`relative ${wrapperClassName}`}>
            {leftIcon && (
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                    {leftIcon}
                </div>
            )}
            <input
                ref={localRef}
                className={`${inputClasses} ${paddingLeft} ${paddingRight} ${className}`}
                {...props}
            />
            {rightElement && (
                <div className="absolute inset-y-0 right-0 flex items-center pr-3">{rightElement}</div>
            )}
        </div>
    );
});
