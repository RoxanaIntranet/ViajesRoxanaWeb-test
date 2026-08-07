import { Head, Link, useForm } from '@inertiajs/react';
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

const MailIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="w-5 h-5"
        aria-hidden="true"
    >
        <path d="M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z" />
        <path d="M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z" />
    </svg>
);

const LockIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path
            fillRule="evenodd"
            d="M12 1.5a5.25 5.25 0 0 0-5.25 5.25v3a3 3 0 0 0-3 3v6.75a3 3 0 0 0 3 3h10.5a3 3 0 0 0 3-3v-6.75a3 3 0 0 0-3-3v-3c0-2.9-2.35-5.25-5.25-5.25Zm3.75 8.25v-3a3.75 3.75 0 1 0-7.5 0v3h7.5Z"
            clipRule="evenodd"
        />
    </svg>
);

const ArrowRightIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="h-5 w-5"
        aria-hidden="true"
    >
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
    </svg>
);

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
                                leftIcon={<MailIcon />}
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
                                leftIcon={<LockIcon />}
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
                                    <ArrowRightIcon />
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
