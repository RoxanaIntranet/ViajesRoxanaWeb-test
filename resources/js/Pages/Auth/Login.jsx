import { Head, Link, useForm } from '@inertiajs/react';
import AuthCard from '@/Components/auth/AuthCard';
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

const UserIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path
            fillRule="evenodd"
            d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"
            clipRule="evenodd"
        />
    </svg>
);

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
                    <form onSubmit={submit}>
                        <div className="flex justify-center mb-6">
                            <img
                                src="/imgs/logo-viajesroxana-min.png"
                                alt="Viajes Roxana"
                                className="h-14 w-auto"
                            />
                        </div>

                        <h1 className="text-center text-xl font-bold text-brand-dark tracking-wide uppercase mb-8">
                            Inicia sesión
                        </h1>

                        {status && (
                            <div
                                className="mb-6 text-sm font-medium text-green-600 text-center"
                                role="status"
                            >
                                {status}
                            </div>
                        )}

                        <div className="mb-5">
                            <Label htmlFor="email">Correo electrónico</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                                placeholder="Ej. tucorreo@gmail.com"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                leftIcon={<MailIcon />}
                            />
                            <FormError message={errors.email} />
                        </div>

                        <div className="mb-4">
                            <Label htmlFor="password">Contraseña</Label>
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

                        {canResetPassword && (
                            <div className="mb-4 text-right">
                                <Link
                                    href={route('password.request')}
                                    className="text-sm font-medium text-brand-dark hover:text-red-700 hover:underline transition-colors duration-200"
                                >
                                    Olvidé mi contraseña
                                </Link>
                            </div>
                        )}

                        <div className="flex items-center mb-6">
                            <Checkbox
                                id="remember_me"
                                name="remember"
                                checked={data.remember}
                                value="1"
                                onChange={(e) => setData('remember', e.target.checked)}
                            />
                            <label htmlFor="remember_me" className="ml-2 text-sm text-gray-700 cursor-pointer">
                                Recordar
                            </label>
                        </div>

                        <Button
                            type="submit"
                            fullWidth
                            size="lg"
                            uppercase
                            loading={processing}
                            loadingText="Ingresando..."
                        >
                            Ingresar
                        </Button>
                    
                    </form>
                    
                </AuthCard>
                

                <p className="text-center text-sm text-gray-600 mt-6">
                    ¿No tienes cuenta? <TextLink href={route('register')}>Regístrate</TextLink>
                </p>

                <p className="mt-8 text-center text-[11px] text-gray-500 leading-relaxed px-2">
                    Consulta las{' '}
                    <a
                        target="_blank"
                        href="https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf"
                        className="text-gray-600 underline hover:text-red-600 transition-colors duration-200"
                        rel="noreferrer"
                    >
                        Políticas de Privacidad
                    </a>{' '}
                    y los{' '}
                    <a
                        target="_blank"
                        href="https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf"
                        className="text-gray-600 underline hover:text-red-600 transition-colors duration-200"
                        rel="noreferrer"
                    >
                        Términos y Condiciones
                    </a>
                    .
                </p>
            </AuthLayout>
        </>
    );
}
