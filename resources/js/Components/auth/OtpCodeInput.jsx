import { useRef } from 'react';

const CODE_LENGTH = 6;

export default function OtpCodeInput({ value, onChange, disabled = false }) {
    const inputRefs = useRef([]);
    const digits = Array.from({ length: CODE_LENGTH }, (_, index) => value[index] ?? '');

    const applyCode = (nextCode) => {
        const sanitized = nextCode.replace(/\D/g, '').slice(0, CODE_LENGTH);
        onChange(Array.from({ length: CODE_LENGTH }, (_, index) => sanitized[index] ?? ''));
    };

    const handleChange = (index, event) => {
        const enteredDigits = event.target.value.replace(/\D/g, '');

        if (!enteredDigits) {
            const nextDigits = [...digits];
            nextDigits[index] = '';
            onChange(nextDigits);
            return;
        }

        if (enteredDigits.length > 1) {
            applyCode(enteredDigits);
            inputRefs.current[Math.min(enteredDigits.length, CODE_LENGTH) - 1]?.focus();
            return;
        }

        const nextDigits = [...digits];
        nextDigits[index] = enteredDigits;
        onChange(nextDigits);
        inputRefs.current[index + 1]?.focus();
    };

    const handleKeyDown = (index, event) => {
        if (event.key === 'Backspace' && !digits[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }

        if (event.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }

        if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (event) => {
        event.preventDefault();
        const pastedCode = event.clipboardData.getData('text').replace(/\D/g, '');
        applyCode(pastedCode);
        inputRefs.current[Math.min(pastedCode.length, CODE_LENGTH) - 1]?.focus();
    };

    return (
        <div
            className="flex justify-center gap-2 sm:gap-3"
            role="group"
            aria-label="Código de verificación de 6 dígitos"
        >
            {digits.map((digit, index) => (
                <input
                    key={index}
                    ref={(element) => {
                        inputRefs.current[index] = element;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    disabled={disabled}
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Dígito ${index + 1}`}
                    className="h-14 w-11 rounded-input border border-gray-200 bg-white text-center text-xl font-bold text-gray-900 transition-colors focus:border-brand focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 sm:w-12"
                    onChange={(event) => handleChange(index, event)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onPaste={handlePaste}
                />
            ))}
        </div>
    );
}
