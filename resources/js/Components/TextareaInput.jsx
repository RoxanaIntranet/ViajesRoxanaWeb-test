import { forwardRef, useImperativeHandle, useRef } from 'react';

export default forwardRef(function TextareaInput(
    { className = '', ...props },
    ref,
) {
    const localRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => localRef.current?.focus(),
    }));

    return (
        <textarea
            {...props}
            className={
                'w-full px-4 py-3 border border-gray-300 rounded-xl bg-white/80 backdrop-blur text-gray-900 shadow-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400 disabled:opacity-60 disabled:cursor-not-allowed ' +
                className
            }
            ref={localRef}
        />
    );
});
