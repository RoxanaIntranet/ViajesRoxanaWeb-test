import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Input from '@/Components/ui/Input';

function PasswordToggleButton({ show, onToggle }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className="text-gray-400 transition-colors duration-200 hover:text-gray-600"
            aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
            {show ? (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
                <Eye className="h-5 w-5" aria-hidden="true" />
            )}
        </button>
    );
}

export default function PasswordInput({ leftIcon, ...props }) {
    const [show, setShow] = useState(false);

    return (
        <Input
            {...props}
            type={show ? 'text' : 'password'}
            leftIcon={leftIcon}
            rightElement={
                <PasswordToggleButton show={show} onToggle={() => setShow((value) => !value)} />
            }
        />
    );
}
