import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Check, CheckCircle2, Lock, X } from 'lucide-react';
import AuthCard from '@/Components/auth/AuthCard';
import PasswordInput from '@/Components/auth/PasswordInput';
import AuthLayout from '@/Layouts/AuthLayout';
import {
    Button,
    FormError,
    Input,
    Label,
} from '@/Components/ui';

const requirementItems = [
    { key: 'minLength', label: 'Mínimo 8 caracteres' },
    { key: 'hasUppercase', label: 'Al menos una letra mayúscula' },
    { key: 'hasNumber', label: 'Al menos un número' },
];

function getPasswordChecks(password) {
    return {
        minLength: password.length >= 8,
        hasUppercase: /[A-Z]/.test(password),
        hasNumber: /\d/.test(password),
    };
}

function RequirementCheckIcon({ met }) {
    if (met) {
        return <Check className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />;
    }

    return <X className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />;
}

function PasswordRequirements({ password }) {
    const checks = getPasswordChecks(password);

    return (
        <div className="mt-3">
            <p className="text-sm font-semibold text-gray-900">
                Tu contraseña debe tener:
            </p>
            <ul className="mt-2 space-y-1.5" aria-label="Requisitos de contraseña">
                {requirementItems.map((item) => (
                    <li
                        key={item.key}
                        className="flex items-center gap-2 text-sm text-gray-600"
                    >
                        <RequirementCheckIcon met={checks[item.key]} />
                        <span>{item.label}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function ResetPassword({ token, email }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token: token,
        email: email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e) => {
        e.preventDefault();

        post(route('password.store'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <AuthLayout promoPosition="left">
            <Head title="Restablecer contraseña" />

            <AuthCard>
                <div className="flex justify-center">
                    <img
                        src="/imgs/logo-viajesroxana-min.png"
                        alt="Viajes Roxana"
                        className="h-16 w-auto"
                    />
                </div>

                <div className="mb-8 mt-6 text-center">
                    <h1 className="text-2xl font-bold text-gray-900">
                        Recupera tu contraseña
                    </h1>
                    <p className="mt-3 text-sm text-gray-600">
                        Ingresa tu nueva contraseña para continuar con tu aventura
                    </p>
                </div>

                <form onSubmit={submit}>
                    <div>
                        <Label
                            htmlFor="email"
                            className="text-xs font-semibold uppercase tracking-wide text-gray-500"
                        >
                            Identidad confirmada
                        </Label>

                        <Input
                            id="email"
                            type="email"
                            name="email"
                            value={data.email}
                            autoComplete="username"
                            readOnly
                            className="border-green-600 bg-green-50 text-gray-900 focus:border-green-600 focus:ring-green-200"
                            leftIcon={<CheckCircle2 className="h-5 w-5 text-green-700" aria-hidden="true" />}
                            onChange={(e) => setData('email', e.target.value)}
                        />
                        <FormError message={errors.email} />
                    </div>

                    <div className="mt-6">
                        <Label
                            htmlFor="password"
                            className="text-xs font-semibold uppercase tracking-wide text-gray-500"
                        >
                            Nueva contraseña
                        </Label>

                        <PasswordInput
                            id="password"
                            name="password"
                            autoComplete="new-password"
                            isFocused
                            placeholder="Ingresa tu nueva contraseña"
                            value={data.password}
                            leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
                            onChange={(e) => setData('password', e.target.value)}
                        />
                        <PasswordRequirements password={data.password} />
                        <FormError message={errors.password} />
                    </div>

                    <div className="mt-6">
                        <Label
                            htmlFor="password_confirmation"
                            className="text-xs font-semibold uppercase tracking-wide text-gray-500"
                        >
                            Confirmar contraseña
                        </Label>

                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            autoComplete="new-password"
                            placeholder="Confirma tu contraseña"
                            value={data.password_confirmation}
                            leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
                            onChange={(e) =>
                                setData('password_confirmation', e.target.value)
                            }
                        />
                        <FormError message={errors.password_confirmation} />
                    </div>

                    <Button
                        type="submit"
                        fullWidth
                        size="lg"
                        loading={processing}
                        loadingText="Restableciendo..."
                        className="mt-8"
                    >
                        Restablecer contraseña
                    </Button>
                </form>

                <Link
                    href={route('login')}
                    className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-brand-dark transition-colors duration-200 hover:text-red-700"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Volver al inicio de sesión
                </Link>
            </AuthCard>
        </AuthLayout>
    );
}
