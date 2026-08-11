import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import AuthCard from '@/Components/auth/AuthCard';
import AuthSectionDivider from '@/Components/auth/AuthSectionDivider';
import AuthLayout from '@/Layouts/AuthLayout';
import {
    Button,
    FormError,
    Input,
    Label,
} from '@/Components/ui';

export default function ForgotPassword({ status }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit = (e) => {
        e.preventDefault();

        post(route('password.email'));
    };

    return (
        <AuthLayout promoPosition="left">
            <Head title="Recuperar contraseña" />

            <AuthCard>
                <div className="flex justify-center">
                    <img
                        src="/imgs/logo-viajesroxana-min.png"
                        alt="Viajes Roxana"
                        className="h-16 w-auto"
                    />
                </div>

                {!status ? (
                    <>
                        <div className="mb-8 mt-6 text-center">
                            <h1 className="text-2xl font-bold text-brand-dark">
                                Restablecer contraseña
                            </h1>
                            <p className="mt-4 text-sm leading-6 text-gray-600">
                                Ingresa el correo con el que registraste tu cuenta.
                                Te enviaremos un enlace para crear una nueva contraseña.
                            </p>
                        </div>

                        <form onSubmit={submit}>
                            <div>
                                <Label
                                    htmlFor="email"
                                    className="text-sm font-semibold text-gray-900"
                                >
                                    Correo electrónico
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    value={data.email}
                                    autoComplete="email"
                                    isFocused
                                    placeholder="nombre@correo.com"
                                    leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
                                    onChange={(e) => setData('email', e.target.value)}
                                />
                                <FormError message={errors.email} />
                            </div>

                            <Button
                                type="submit"
                                fullWidth
                                size="lg"
                                loading={processing}
                                loadingText="Enviando enlace..."
                                className="mt-6"
                            >
                                Enviar enlace
                            </Button>
                        </form>

                        <AuthSectionDivider className="mb-5" />

                        <Link
                            href={route('login')}
                            className="flex items-center justify-center gap-2 text-sm font-medium text-gray-700 transition-colors duration-200 hover:text-brand-dark"
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            Volver al inicio de sesión
                        </Link>
                    </>
                ) : (
                    <>
                        <div className="mt-6 flex justify-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                                <CheckCircle2
                                    className="h-10 w-10 text-green-600"
                                    aria-hidden="true"
                                />
                            </div>
                        </div>

                        <div className="mt-8 text-center">
                            <h1 className="text-3xl font-bold text-gray-900">
                                ¡Revisa tu correo!
                            </h1>
                            <p className="mt-4 text-base leading-8 text-gray-700">
                                Si existe una cuenta asociada a este correo,
                                te enviaremos un enlace para restablecer tu contraseña.
                            </p>
                            <p className="mt-4 text-base text-gray-700">
                                El enlace expirará en <span className="font-bold">15 minutos.</span>
                            </p>
                        </div>

                        <div className="mt-8 flex items-start gap-3 rounded-input bg-gray-50 px-5 py-4">
                            <Mail className="mt-0.5 h-6 w-6 shrink-0 text-green-600" aria-hidden="true" />
                            <p className="text-sm leading-6 text-gray-700">
                                No olvides revisar tu carpeta de spam o correo no deseado.
                            </p>
                        </div>

                        <Link
                            href={route('login')}
                            className="mt-8 inline-flex w-full items-center justify-center rounded-input bg-brand px-4 py-3.5 text-base font-bold text-white transition-colors duration-200 hover:bg-brand-dark"
                        >
                            Aceptar
                        </Link>
                    </>
                )}
            </AuthCard>
        </AuthLayout>
    );
}
