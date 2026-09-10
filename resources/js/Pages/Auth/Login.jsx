import { useEffect, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowLeft,
    ArrowRight,
    ChevronRight,
    Lock,
    Mail,
    MessageCircle,
} from 'lucide-react';
import AuthBrandHeader from '@/Components/auth/AuthBrandHeader';
import AuthCard from '@/Components/auth/AuthCard';
import AuthSectionDivider from '@/Components/auth/AuthSectionDivider';
import AuthSecurityBadge from '@/Components/auth/AuthSecurityBadge';
import OtpCodeInput from '@/Components/auth/OtpCodeInput';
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
const OTP_STEP = {
    LOGIN: 'login',
    CHANNEL: 'channel',
    VERIFY: 'verify',
};

const emptyOtp = () => Array(6).fill('');

const responseMessage = (error, fallback) => (
    error.response?.data?.message
    ?? error.response?.data?.errors?.email?.[0]
    ?? error.response?.data?.errors?.channel?.[0]
    ?? error.response?.data?.errors?.code?.[0]
    ?? fallback
);

export default function Login({ canResetPassword, status }) {
    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
        transform,
    } = useForm({
        email: '',
        password: '',
        remember: false,
    });
    const [otpStep, setOtpStep] = useState(OTP_STEP.LOGIN);
    const [channels, setChannels] = useState({ email: '', whatsapp: null });
    const [selectedChannel, setSelectedChannel] = useState('email');
    const [destination, setDestination] = useState('');
    const [otpDigits, setOtpDigits] = useState(emptyOtp);
    const [otpProcessing, setOtpProcessing] = useState(false);
    const [expiresAt, setExpiresAt] = useState(null);
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [resendSeconds, setResendSeconds] = useState(0);
    const [expirationNotified, setExpirationNotified] = useState(false);

    useEffect(() => {
        if (!status) {
            return;
        }

        showToast(status, 'success', 'top-end');
    }, [status]);

    useEffect(() => {
        if (!expiresAt) {
            return undefined;
        }

        const updateCountdown = () => {
            const remaining = Math.max(
                0,
                Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000),
            );
            setSecondsLeft(remaining);
        };

        updateCountdown();
        const timer = window.setInterval(updateCountdown, 1000);

        return () => window.clearInterval(timer);
    }, [expiresAt]);

    useEffect(() => {
        if (resendSeconds <= 0) {
            return undefined;
        }

        const timer = window.setInterval(() => {
            setResendSeconds((current) => Math.max(0, current - 1));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [resendSeconds]);

    useEffect(() => {
        if (
            otpStep === OTP_STEP.VERIFY
            && expiresAt
            && secondsLeft === 0
            && !expirationNotified
        ) {
            setExpirationNotified(true);
            showToast(
                'Código expirado',
                'error',
                'top-end',
                'Solicita un nuevo código para continuar.',
            );
        }
    }, [expirationNotified, expiresAt, otpStep, secondsLeft]);

    const submit = (e) => {
        e.preventDefault();

        transform((formData) => ({
            ...formData,
            remember: formData.remember ? 1 : 0,
        }));

        post(route('login'), {
            // Sustituye /login en el historial para que Atrás no restaure el formulario.
            replace: true,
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

    const openOtpChannels = async () => {
        if (!data.email.trim()) {
            showToast(
                'Ingresa tu correo',
                'warning',
                'top-end',
                'Necesitamos identificar tu cuenta antes de mostrar los canales.',
            );
            return;
        }

        setOtpProcessing(true);

        try {
            const response = await axios.post(route('login.otp.channels'), {
                email: data.email,
            });
            setChannels(response.data);
            setSelectedChannel('email');
            setOtpStep(OTP_STEP.CHANNEL);
        } catch (error) {
            showToast(
                'No pudimos continuar',
                'error',
                'top-end',
                responseMessage(error, 'Revisa el correo ingresado e inténtalo nuevamente.'),
            );
        } finally {
            setOtpProcessing(false);
        }
    };

    const sendCode = async () => {
        if (resendSeconds > 0) {
            return;
        }

        setOtpProcessing(true);

        try {
            const response = await axios.post(route('login.otp.send'), {
                channel: selectedChannel,
            });
            setDestination(response.data.destination);
            setExpiresAt(response.data.expires_at);
            setSecondsLeft(5 * 60);
            setResendSeconds(response.data.resend_after);
            setExpirationNotified(false);
            setOtpDigits(emptyOtp());
            setOtpStep(OTP_STEP.VERIFY);
            showToast(
                'Código enviado',
                'success',
                'top-end',
                `Revisa ${selectedChannel === 'email' ? 'tu correo electrónico' : 'WhatsApp'}.`,
            );
        } catch (error) {
            if (error.response?.status === 429) {
                setResendSeconds(error.response.data.retry_after ?? 60);
            }

            showToast(
                'No pudimos enviar el código',
                error.response?.status === 429 ? 'warning' : 'error',
                'top-end',
                responseMessage(error, 'Inténtalo nuevamente en unos minutos.'),
            );
        } finally {
            setOtpProcessing(false);
        }
    };

    const verifyCode = async (event) => {
        event.preventDefault();
        const code = otpDigits.join('');

        if (code.length !== 6) {
            showToast(
                'Código incompleto',
                'warning',
                'top-end',
                'Ingresa los 6 dígitos para continuar.',
            );
            return;
        }

        setOtpProcessing(true);

        try {
            const response = await axios.post(route('login.otp.verify'), { code });
            showToast(
                'Código verificado',
                'success',
                'top-end',
                'Iniciando sesión automáticamente.',
            );
            window.setTimeout(() => {
                window.location.replace(response.data.redirect);
            }, 650);
        } catch (error) {
            const attemptsRemaining = error.response?.data?.attempts_remaining;
            const detail = attemptsRemaining > 0
                ? `${responseMessage(error, 'Código incorrecto')} Te quedan ${attemptsRemaining} intentos.`
                : responseMessage(error, 'Solicita un nuevo código para continuar.');

            if (['expired', 'exhausted', 'missing'].includes(error.response?.data?.status)) {
                setSecondsLeft(0);
                setExpirationNotified(true);
            }

            showToast(
                error.response?.data?.status === 'expired'
                    ? 'Código expirado'
                    : 'No pudimos verificar el código',
                'error',
                'top-end',
                detail,
            );
            setOtpDigits(emptyOtp());
            setOtpProcessing(false);
        }
    };

    const formatTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;

        return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
    };

    return (
        <>
            <Head title="Iniciar sesión" />

            <AuthLayout promoPosition="left">
                <AuthCard>
                    <AuthBrandHeader className="mb-8" />

                    {otpStep === OTP_STEP.LOGIN && (
                        <>
                            <div className="mb-8 text-center">
                                <h1 className="text-2xl font-bold text-gray-900">¡Bienvenido!</h1>
                                <div className="mx-auto mt-3 h-1 w-12 rounded-full bg-brand" aria-hidden="true" />
                                <p className="mt-3 text-sm text-gray-500">Inicia sesión para continuar</p>
                            </div>

                            <form onSubmit={submit}>
                                <div className="mb-5">
                                    <Label htmlFor="email" className="font-semibold text-gray-900">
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
                                    <Label htmlFor="password" className="font-semibold text-gray-900">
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
                                            className="ml-2 cursor-pointer text-sm text-gray-600"
                                        >
                                            Recordarme
                                        </label>
                                    </div>

                                    {canResetPassword && (
                                        <Link
                                            href={route('password.request')}
                                            className="shrink-0 text-sm font-medium text-brand transition-colors duration-200 hover:text-brand-dark"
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

                            <AuthSectionDivider label="O" />

                            <div className="text-center">
                                <button
                                    type="button"
                                    disabled={otpProcessing}
                                    className="inline-flex items-center gap-1 text-sm font-semibold text-brand transition-colors hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                                    onClick={openOtpChannels}
                                >
                                    {otpProcessing
                                        ? 'Comprobando...'
                                        : 'Iniciar sesión con código de acceso'}
                                    {!otpProcessing && (
                                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </button>
                                <p className="mt-1 text-sm text-gray-500">
                                    Recibe un código por WhatsApp o correo.
                                </p>
                            </div>

                            <p className="mt-7 text-center text-sm text-gray-600">
                                ¿Aún no tienes cuenta?{' '}
                                <TextLink href={route('register')} className="uppercase">
                                    Regístrate
                                </TextLink>
                            </p>

                            <AuthSecurityBadge className="mt-6" />

                            <p className="mt-4 text-center text-[11px] leading-relaxed text-gray-500">
                                Consulta las{' '}
                                <a
                                    target="_blank"
                                    href={privacyPolicyUrl}
                                    className="text-gray-600 underline transition-colors duration-200 hover:text-brand"
                                    rel="noreferrer"
                                >
                                    Políticas de Privacidad
                                </a>{' '}
                                y los{' '}
                                <a
                                    target="_blank"
                                    href={termsUrl}
                                    className="text-gray-600 underline transition-colors duration-200 hover:text-brand"
                                    rel="noreferrer"
                                >
                                    Términos y Condiciones
                                </a>
                                .
                            </p>
                        </>
                    )}

                    {otpStep === OTP_STEP.CHANNEL && (
                        <>
                            <div className="mb-7 text-center">
                                <h1 className="text-2xl font-bold text-gray-900">
                                    ¿Cómo quieres recibir tu código?
                                </h1>
                                <p className="mt-3 text-sm text-gray-500">Selecciona una opción</p>
                            </div>

                            <div className="space-y-3" role="radiogroup" aria-label="Canal para recibir el código">
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={selectedChannel === 'email'}
                                    className={`flex w-full items-center gap-4 rounded-input border p-4 text-left transition-colors ${
                                        selectedChannel === 'email'
                                            ? 'border-brand bg-red-50'
                                            : 'border-gray-200 bg-white hover:border-red-200'
                                    }`}
                                    onClick={() => setSelectedChannel('email')}
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-brand">
                                        <Mail className="h-5 w-5" aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-gray-900">Correo electrónico</span>
                                        <span className="block truncate text-sm text-gray-500">{channels.email}</span>
                                    </span>
                                    <span className={`h-5 w-5 rounded-full border-2 ${
                                        selectedChannel === 'email' ? 'border-brand bg-brand ring-4 ring-red-100' : 'border-gray-300'
                                    }`} aria-hidden="true" />
                                </button>

                                {channels.whatsapp && (
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={selectedChannel === 'whatsapp'}
                                        className={`flex w-full items-center gap-4 rounded-input border p-4 text-left transition-colors ${
                                            selectedChannel === 'whatsapp'
                                                ? 'border-brand bg-red-50'
                                                : 'border-gray-200 bg-white hover:border-red-200'
                                        }`}
                                        onClick={() => setSelectedChannel('whatsapp')}
                                    >
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                                            <MessageCircle className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold text-gray-900">WhatsApp</span>
                                            <span className="block truncate text-sm text-gray-500">{channels.whatsapp}</span>
                                        </span>
                                        <span className={`h-5 w-5 rounded-full border-2 ${
                                            selectedChannel === 'whatsapp' ? 'border-brand bg-brand ring-4 ring-red-100' : 'border-gray-300'
                                        }`} aria-hidden="true" />
                                    </button>
                                )}
                            </div>

                            <Button
                                type="button"
                                fullWidth
                                size="lg"
                                loading={otpProcessing}
                                loadingText="Enviando..."
                                className="relative mt-6 px-5"
                                onClick={sendCode}
                            >
                                Enviar código
                                {!otpProcessing && (
                                    <ArrowRight className="absolute right-5 h-5 w-5" aria-hidden="true" />
                                )}
                            </Button>

                            <button
                                type="button"
                                className="mt-5 flex w-full items-center justify-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-brand-dark"
                                onClick={() => setOtpStep(OTP_STEP.LOGIN)}
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Volver
                            </button>
                        </>
                    )}

                    {otpStep === OTP_STEP.VERIFY && (
                        <>
                            <div className="mb-7 text-center">
                                <h1 className="text-2xl font-bold text-gray-900">Verifica tu código</h1>
                                <p className="mt-4 text-sm leading-6 text-gray-600">
                                    Te enviamos un código a
                                    <span className="block font-semibold text-gray-900">{destination}</span>
                                </p>
                            </div>

                            <form onSubmit={verifyCode}>
                                <Label className="mb-3 block font-semibold text-gray-900">
                                    Código de verificación
                                </Label>
                                <OtpCodeInput
                                    value={otpDigits}
                                    onChange={setOtpDigits}
                                    disabled={otpProcessing}
                                />

                                <p className="mt-5 text-center text-sm text-gray-600" aria-live="polite">
                                    {secondsLeft > 0 ? (
                                        <>
                                            El código vence en{' '}
                                            <span className="font-bold text-brand">{formatTime(secondsLeft)}</span>
                                        </>
                                    ) : (
                                        <span className="font-semibold text-brand">El código expiró</span>
                                    )}
                                </p>

                                <Button
                                    type="submit"
                                    fullWidth
                                    size="lg"
                                    loading={otpProcessing}
                                    loadingText="Verificando..."
                                    disabled={secondsLeft === 0}
                                    className="relative mt-6 px-5"
                                >
                                    Verificar código
                                    {!otpProcessing && (
                                        <ArrowRight className="absolute right-5 h-5 w-5" aria-hidden="true" />
                                    )}
                                </Button>
                            </form>

                            <div className="mt-5 text-center text-sm text-gray-600">
                                <span>¿No llegó? </span>
                                <button
                                    type="button"
                                    disabled={resendSeconds > 0 || otpProcessing}
                                    className="font-semibold text-brand transition-colors hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                                    onClick={sendCode}
                                >
                                    {resendSeconds > 0
                                        ? `Reenviar en ${resendSeconds} s`
                                        : 'Reenviar código'}
                                </button>
                            </div>

                            <button
                                type="button"
                                className="mt-5 flex w-full items-center justify-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-brand-dark"
                                onClick={() => setOtpStep(OTP_STEP.CHANNEL)}
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                Volver
                            </button>
                        </>
                    )}
                </AuthCard>
            </AuthLayout>
        </>
    );
}
