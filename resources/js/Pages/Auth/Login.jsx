import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import AuthBrandHeader from '@/Components/auth/AuthBrandHeader';
import AuthCard from '@/Components/auth/AuthCard';
import AuthSectionDivider from '@/Components/auth/AuthSectionDivider';
import AuthSecurityBadge from '@/Components/auth/AuthSecurityBadge';
import PasswordInput from '@/Components/auth/PasswordInput';
import AuthLayout from '@/Layouts/AuthLayout';
import {
    Button,
    Checkbox,
    FormError,
    Input,
    Label,
    TextLink,
} from '@/Components/ui';
import { showToast } from '@/utils/swal';

const privacyPolicyUrl = 'https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf';
const termsUrl = 'https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf';

export default function Login({ canResetPassword, status }) {
    const { data, setData, post, processing, errors, reset, transform } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();

        transform((formData) => ({
            ...formData,
            remember: formData.remember ? 1 : 0,
        }));

        post(route('login'), {
            onFinish: () => reset('password'),
            onSuccess: () => {
                showToast(
                    'Inicio de sesión exitoso',
                    'success',
                    'top-end',
                    'Bienvenido nuevamente',
                );
            },
            onError: (errs) => {
                // Para credenciales inválidas usamos mensaje genérico (UX); si hay throttling, mostramos el detalle.
                const emailError = errs?.email;
                const text =
                    typeof emailError === 'string' && emailError.trim()
                        ? emailError
                        : 'Revisa tu correo y contraseña e inténtalo de nuevo.';

                showToast(
                    'No pudimos iniciar sesión',
                    'error',
                    'top-end',
                    text,
                );
            },
        });
    };

    return (
        <>
            <Head title="Iniciar sesión" />

            <AuthLayout promoPosition="left">
                <AuthCard>
                    <AuthBrandHeader className="mb-8" />

                    <div className="mb-8 text-center">
                        <h1 className="text-2xl font-bold text-gray-900">¡Bienvenido!</h1>
                        <div className="mx-auto mt-3 h-1 w-12 rounded-full bg-brand" aria-hidden="true" />
                        <p className="mt-3 text-sm text-gray-500">Inicia sesión para continuar</p>
                    </div>

                    <form onSubmit={submit}>
                        {status && (
                            <div
                                className="mb-6 text-sm font-medium text-green-600 text-center"
                                role="status"
                            >
                                {status}
                            </div>
                        )}

                        <div className="mb-5">
                            <Label htmlFor="email" className="text-sm font-semibold text-gray-900">
                                Correo electrónico
                            </Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                                placeholder="ejemplo@correo.com"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
                            />
                            <FormError message={errors.email} />
                        </div>

                        <div className="mb-5">
                            <Label htmlFor="password" className="text-sm font-semibold text-gray-900">
                                Contraseña
                            </Label>
                            <PasswordInput
                                id="password"
                                name="password"
                                autoComplete="current-password"
                                required
                                placeholder="Ingresa tu contraseña"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
                            />
                            <FormError message={errors.password} />
                        </div>

                        <div className="mb-6 flex items-center justify-between gap-3">
                            <div className="flex items-center">
                                <Checkbox
                                    id="remember_me"
                                    name="remember"
                                    checked={data.remember}
                                    value="1"
                                    onChange={(e) => setData('remember', e.target.checked)}
                                />
                                <label
                                    htmlFor="remember_me"
                                    className="ml-2 text-sm text-gray-600 cursor-pointer"
                                >
                                    Recordarme
                                </label>
                            </div>

                            {canResetPassword && (
                                <Link
                                    href={route('password.request')}
                                    className="text-sm font-medium text-brand hover:text-brand-dark transition-colors duration-200 shrink-0"
                                >
                                    ¿Olvidaste tu contraseña?
                                </Link>
                            )}
                        </div>

                        <Button
                            type="submit"
                            fullWidth
                            size="lg"
                            loading={processing}
                            loadingText="Ingresando..."
                            className="relative px-5"
                        >
                            <span>Iniciar sesión</span>
                            {!processing && (
                                <span className="absolute right-5 top-1/2 -translate-y-1/2">
                                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                                </span>
                            )}
                        </Button>
                    </form>

                    <AuthSectionDivider />

                    <p className="text-center text-sm text-gray-600">
                        ¿No tienes cuenta? <TextLink href={route('register')}>Regístrate</TextLink>
                    </p>

                    <AuthSecurityBadge className="mt-6" /> 
                    

                    <p className="mt-4 text-center text-[11px] text-gray-500 leading-relaxed">
                        Consulta las{' '}
                        <a
                            target="_blank"
                            href={privacyPolicyUrl}
                            className="text-gray-600 underline hover:text-brand transition-colors duration-200"
                            rel="noreferrer"
                        >
                            Políticas de Privacidad
                        </a>{' '}
                        y los{' '}
                        <a
                            target="_blank"
                            href={termsUrl}
                            className="text-gray-600 underline hover:text-brand transition-colors duration-200"
                            rel="noreferrer"
                        >
                            Términos y Condiciones
                        </a>
                        .
                    </p>
                </AuthCard>
            </AuthLayout>
        </>
    );
}
