import { useEffect, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    Clock3,
    Lock,
    Mail,
    MessageCircle,
    RefreshCw,
} from 'lucide-react';
import AuthBrandHeader from '@/Components/auth/AuthBrandHeader';
import AuthCard from '@/Components/auth/AuthCard';
import AuthSectionDivider from '@/Components/auth/AuthSectionDivider';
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
import { showSuccessModal, showToast } from '@/utils/swal';

// ============================================
// CONFIGURACIÓN
// ============================================
const privacyPolicyUrl =
    'https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf';
const termsUrl =
    'https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf';

// La vigencia efectiva debe configurarse también en Laravel.
const OTP_RESEND_SECONDS = 60;
const OTP_STEP = {
    LOGIN: 'login',
    FORGOT_CHOICE: 'forgot_choice',
    RESET_PASSWORD: 'reset_password',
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

// El backend distingue "esta cuenta no existe" del resto de fallos de acceso.
const notifyAccessError = (message, fallbackTitle) => {
    const detail = typeof message === 'string' && message.trim()
        ? message
        : 'Verifique el correo e inténtelo nuevamente.';
    const accountMissing = /no existe/i.test(detail);

    showToast(
        accountMissing ? 'Esta cuenta no existe' : fallbackTitle,
        'error',
        'top-end',
        accountMissing
            ? 'Revise el correo o regístrese para crear una cuenta.'
            : detail
    );
};

const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
};

const remainingSeconds = (timestamp) => {
    if (!timestamp) return 0;
    const deadline = new Date(timestamp).getTime();
    if (!Number.isFinite(deadline)) return 0;
    return Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000)
    );
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
export default function Login({
    canResetPassword,
    status,
    cuentaEliminada = false,
}) {
    // Inicio de sesión normal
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

    // Navegación
    const [otpStep, setOtpStep] = useState(
        OTP_STEP.LOGIN
    );

    // Opciones vinculadas al correo ingresado en el login
    const [channels, setChannels] = useState({ email: '', whatsapp: null });
    const [selectedChannel, setSelectedChannel] = useState('email');
    const [resetProcessing, setResetProcessing] = useState(false);

    // OTP
    const [otpDigits, setOtpDigits] = useState(emptyOtp);
    const [otpProcessing, setOtpProcessing] = useState(false);
    const [destination, setDestination] = useState('');

    // Temporizadores
    const [expiresAt, setExpiresAt] = useState(null);
    const [resendAt, setResendAt] = useState(null);
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [resendSeconds, setResendSeconds] = useState(0);
    const [expirationNotified, setExpirationNotified] =
        useState(false);

    // ========================================
    // NOTIFICACIONES
    // ========================================
    useEffect(() => {
        if (cuentaEliminada) {
            showSuccessModal(
                'Cuenta eliminada exitosamente',
                'Su cuenta y los datos de su hijo(a) han sido eliminados de nuestra plataforma.'
            );
            return;
        }

        if (status) {
            showToast(
                status,
                'success',
                'top-end'
            );
        }
    }, [status, cuentaEliminada]);

    // ========================================
    // TEMPORIZADORES
    // ========================================
    useEffect(() => {
        if (!expiresAt && !resendAt) {
            return undefined;
        }
        const updateCountdown = () => {
            setSecondsLeft(
                remainingSeconds(expiresAt)
            );
            setResendSeconds(
                remainingSeconds(resendAt)
            );
        };
        updateCountdown();
        const timer = window.setInterval(
            updateCountdown,
            1000
        );
        return () => {
            window.clearInterval(timer);
        };
    }, [expiresAt, resendAt]);

    // Notificar expiración una sola vez
    useEffect(() => {
        if (
            otpStep === OTP_STEP.VERIFY &&
            expiresAt &&
            secondsLeft === 0 &&
            !expirationNotified
        ) {
            setExpirationNotified(true);
            showToast(
                'Código expirado',
                'warning',
                'top-end',
                'Solicite un nuevo código para continuar.'
            );
        }
    }, [
        otpStep,
        expiresAt,
        secondsLeft,
        expirationNotified,
    ]);

    // ========================================
    // LOGIN NORMAL
    // ========================================
    const submit = (e) => {
        e.preventDefault();
        transform((formData) => ({
            ...formData,
            remember: formData.remember ? 1 : 0,
        }));
        post(route('login'), {
            replace: true,
            onFinish: () => {
                reset('password');
            },
            onSuccess: () => {
                showToast(
                    'Inicio de sesión exitoso',
                    'success',
                    'top-end',
                    'Bienvenido nuevamente'
                );
            },
            onError: (errs) => {
                notifyAccessError(
                    errs?.email,
                    'No pudimos iniciar sesión'
                );
            },
        });
    };

    // ========================================
    // VALIDAR CORREO DEL LOGIN
    // ========================================
    const validateEmail = () => {
        const email = data.email.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast('Correo requerido', 'warning', 'top-end',
                'Ingrese un correo electrónico válido en el inicio de sesión.');
            return false;
        }
        return true;
    };

    // ========================================
    // REGISTRAR CÓDIGO ENVIADO
    // ========================================
    const registerSentCode = (response) => {
        const serverExpiry = response.data?.expires_at;
        if (!serverExpiry) {
            throw new Error(
                'El servidor no devolvió la expiración del código.'
            );
        }
        const expiryMs = new Date(
            serverExpiry
        ).getTime();
        if (
            !Number.isFinite(expiryMs) ||
            expiryMs <= Date.now()
        ) {
            throw new Error(
                'La fecha de expiración no es válida.'
            );
        }
        const resendAfter = Math.max(
            0,
            Number(
                response.data?.resend_after
                ?? OTP_RESEND_SECONDS
            ) || OTP_RESEND_SECONDS
        );
        setExpiresAt(serverExpiry);
        setResendAt(
            new Date(
                Date.now() + resendAfter * 1000
            ).toISOString()
        );
        setSecondsLeft(
            remainingSeconds(serverExpiry)
        );
        setResendSeconds(resendAfter);
        setDestination(
            response.data?.destination || (selectedChannel === 'email' ? data.email : 'su WhatsApp')
        );
        setOtpDigits(emptyOtp());
        setExpirationNotified(false);
        setOtpStep(OTP_STEP.VERIFY);
    };

    // ========================================
    // OBTENER CANALES DEL CORREO INGRESADO
    // ========================================
    const openOtpChannels = async () => {
        if (otpProcessing || !validateEmail()) return;
        setOtpProcessing(true);
        try {
            const response = await axios.post(route('login.otp.channels'), {
                email: data.email.trim(),
            });
            setChannels(response.data);
            setSelectedChannel('email');
            setOtpStep(OTP_STEP.FORGOT_CHOICE);
        } catch (error) {
            notifyAccessError(
                responseMessage(error, 'Verifique el correo e inténtelo nuevamente.'),
                'No pudimos continuar'
            );
        } finally {
            setOtpProcessing(false);
        }
    };

    // ========================================
    // ENVIAR OTP POR EL CANAL ELEGIDO
    // ========================================
    const sendCode = async () => {
        if (otpProcessing || !validateEmail()) return;
        setOtpProcessing(true);
        try {
            const response = await axios.post(route('login.otp.send'), {
                channel: selectedChannel,
            });
            registerSentCode(response);
            showToast('Código enviado', 'success', 'top-end',
                `Revise ${selectedChannel === 'email' ? 'su correo electrónico' : 'su WhatsApp'}. El código vence en 5 minutos.`);
        } catch (error) {
            if (error.response?.status === 429) {
                const retryAfter = Math.max(1, Number(error.response?.data?.retry_after ?? OTP_RESEND_SECONDS) || OTP_RESEND_SECONDS);
                setResendAt(new Date(Date.now() + retryAfter * 1000).toISOString());
                setResendSeconds(retryAfter);
            }
            showToast('No pudimos enviar el código', 'error', 'top-end',
                responseMessage(error, 'Inténtelo nuevamente en unos momentos.'));
        } finally {
            setOtpProcessing(false);
        }
    };

    // ========================================
    // RESTABLECER CONTRASEÑA SIN PEDIR CORREO OTRA VEZ
    // ========================================
    const sendPasswordReset = async () => {
        if (resetProcessing || !validateEmail()) return;
        setResetProcessing(true);
        try {
            await axios.post(route('password.email'), { email: data.email.trim() });
            showToast('Solicitud recibida', 'success', 'top-end',
                'Si el correo tiene una cuenta registrada, recibirá un enlace para restablecer su contraseña.');
        } catch (error) {
            showToast('No pudimos enviar el enlace', 'error', 'top-end',
                responseMessage(error, 'Inténtelo nuevamente más tarde.'));
        } finally {
            setResetProcessing(false);
        }
    };

    // ========================================
    // REENVIAR CÓDIGO
    // ========================================
    const resendCode = async () => {
        if (
            otpProcessing ||
            remainingSeconds(resendAt) > 0
        ) {
            return;
        }
        setOtpProcessing(true);
        try {
            const response = await axios.post(
                route('login.otp.send'),
                {
                    channel: selectedChannel,
                }
            );
            registerSentCode(response);
            showToast(
                'Nuevo código enviado',
                'success',
                'top-end',
                'Revise el canal seleccionado. El código anterior ya no debe utilizarse.'
            );
        } catch (error) {
            if (error.response?.status === 429) {
                const retryAfter = Math.max(
                    1,
                    Number(
                        error.response?.data?.retry_after
                        ?? OTP_RESEND_SECONDS
                    ) || OTP_RESEND_SECONDS
                );
                setResendAt(
                    new Date(
                        Date.now() + retryAfter * 1000
                    ).toISOString()
                );
                setResendSeconds(retryAfter);
            }
            showToast(
                'No pudimos reenviar el código',
                error.response?.status === 429
                    ? 'warning'
                    : 'error',
                'top-end',
                responseMessage(
                    error,
                    'Inténtelo nuevamente en unos momentos.'
                )
            );
        } finally {
            setOtpProcessing(false);
        }
    };

    // ========================================
    // VERIFICAR OTP
    // ========================================
    const verifyCode = async (event) => {
        event.preventDefault();
        if (otpProcessing) return;
        const code = otpDigits.join('');
        if (!/^\d{6}$/.test(code)) {
            showToast(
                'Código incompleto',
                'warning',
                'top-end',
                'Ingrese los 6 dígitos.'
            );
            return;
        }
        if (remainingSeconds(expiresAt) <= 0) {
            setSecondsLeft(0);
            showToast(
                'Código expirado',
                'error',
                'top-end',
                'Solicite un nuevo código.'
            );
            return;
        }
        setOtpProcessing(true);
        try {
            const response = await axios.post(
                route('login.otp.verify'),
                {
                    code,
                }
            );
            const redirectUrl =
                response.data?.redirect;
            if (!redirectUrl) {
                throw new Error(
                    'El servidor no indicó dónde continuar.'
                );
            }
            showToast(
                'Código verificado',
                'success',
                'top-end',
                'Iniciando sesión automáticamente.'
            );
            window.location.replace(redirectUrl);
        } catch (error) {
            const attemptsRemaining =
                error.response?.data?.attempts_remaining;
            const errorStatus =
                error.response?.data?.status;
            let detail = responseMessage(
                error,
                error.message || 'Código incorrecto.'
            );
            if (
                typeof attemptsRemaining === 'number' &&
                attemptsRemaining > 0
            ) {
                detail += ` Te quedan ${attemptsRemaining} intentos.`;
            }
            if (
                ['expired', 'exhausted', 'missing']
                    .includes(errorStatus)
            ) {
                setExpiresAt(null);
                setSecondsLeft(0);
                setExpirationNotified(true);
            }
            showToast(
                errorStatus === 'expired'
                    ? 'Código expirado'
                    : 'No pudimos verificar el código',
                'error',
                'top-end',
                detail
            );
            setOtpDigits(emptyOtp());
            setOtpProcessing(false);
        }
    };

    // ========================================
    // CAMBIAR MÉTODO DE ENVÍO
    // ========================================
    const changeChannel = () => {
        setOtpDigits(emptyOtp());
        setExpiresAt(null);
        setSecondsLeft(0);
        setDestination('');
        setExpirationNotified(false);
        setOtpStep(OTP_STEP.FORGOT_CHOICE);
    };

    // ========================================
    // INTERFAZ
    // ========================================
    return (
        <>
            <Head title="Iniciar sesión" />
            <AuthLayout promoPosition="left" backgroundClassName="bg-red-50">
                <AuthCard>
                    <AuthBrandHeader className="mb-8" />

                    {/* ==========================
                        PANTALLA DE LOGIN
                    ========================== */}
                    {otpStep === OTP_STEP.LOGIN && (
                        <>
                            <div className="mb-8 text-center">
                                <h1 className="text-2xl font-bold text-gray-900">
                                    Acompañe el viaje de su menor
                                </h1>
                                <div
                                    className="mx-auto mt-3 h-1 w-12 rounded-full bg-brand"
                                    aria-hidden="true"
                                />
                                <p className="mt-3 text-sm text-gray-500">
                                    Inicie sesión para consultar todos los detalles
                                </p>
                            </div>
                            <form onSubmit={submit}>
                                {/* CORREO */}
                                <div className="mb-5">
                                    <Label
                                        htmlFor="email"
                                        className="font-semibold text-gray-900"
                                    >
                                        Correo electrónico
                                    </Label>
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        placeholder="apoderado@correo.com"
                                        value={data.email}
                                        onChange={(e) =>
                                            setData(
                                                'email',
                                                e.target.value
                                            )
                                        }
                                        leftIcon={
                                            <Mail
                                                className="h-5 w-5"
                                                aria-hidden="true"
                                            />
                                        }
                                    />
                                    <FormError message={errors.email} />
                                </div>
                                {/* CONTRASEÑA */}
                                <div className="mb-5">
                                    <Label
                                        htmlFor="password"
                                        className="font-semibold text-gray-900"
                                    >
                                        Contraseña
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        autoComplete="current-password"
                                        required
                                        placeholder="Ingrese su contraseña"
                                        value={data.password}
                                        onChange={(e) =>
                                            setData(
                                                'password',
                                                e.target.value
                                            )
                                        }
                                        leftIcon={
                                            <Lock
                                                className="h-5 w-5"
                                                aria-hidden="true"
                                            />
                                        }
                                    />
                                    <FormError message={errors.password} />
                                </div>
                                {/* RECORDAR Y RECUPERAR */}
                                <div className="mb-6 flex items-center justify-between gap-3">
                                    <div className="flex items-center">
                                        <Checkbox
                                            id="remember_me"
                                            name="remember"
                                            checked={data.remember}
                                            value="1"
                                            onChange={(e) =>
                                                setData(
                                                    'remember',
                                                    e.target.checked
                                                )
                                            }
                                        />
                                        <label
                                            htmlFor="remember_me"
                                            className="ml-2 cursor-pointer text-sm text-gray-600"
                                        >
                                            Recordarme
                                        </label>
                                    </div>
                                    {canResetPassword && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openOtpChannels()
                                            }
                                            className="shrink-0 text-sm font-medium text-brand hover:text-brand-dark"
                                        >
                                            ¿Olvidó su contraseña?
                                        </button>
                                    )}
                                </div>
                                {/* INGRESAR */}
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
                                        <ArrowRight
                                            className="absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2"
                                            aria-hidden="true"
                                        />
                                    )}
                                </Button>
                            </form>
                            <p className="mt-7 text-center text-sm text-gray-600">
                                ¿Aún no tienes cuenta?{' '}
                                <TextLink
                                    href={route('register')}
                                >
                                    Crear una cuenta
                                </TextLink>
                            </p>
                            <p className="mt-4 text-center text-[11px] leading-relaxed text-gray-500">
                                Consulte las{' '}
                                <a
                                    target="_blank"
                                    href={privacyPolicyUrl}
                                    className="text-gray-600 underline hover:text-brand"
                                    rel="noreferrer"
                                >
                                    Políticas de Privacidad
                                </a>
                                {' '}y los{' '}
                                <a
                                    target="_blank"
                                    href={termsUrl}
                                    className="text-gray-600 underline hover:text-brand"
                                    rel="noreferrer"
                                >
                                    Términos y Condiciones
                                </a>
                                .
                            </p>
                        </>
                    )}

                    {/* ==========================
                        RECUPERAR ACCESO
                    ========================== */}
                    {otpStep === OTP_STEP.FORGOT_CHOICE && (
                        <div className="pb-16 text-center sm:pb-8">
                            <h1 className="text-2xl font-bold leading-tight text-gray-900">
                                ¿Dónde desea recibir su código?
                            </h1>

                            <div className="mt-6 text-left">
                            <div className="space-y-3" role="radiogroup" aria-label="Elegir una forma de ingreso">
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={selectedChannel === 'email'}
                                    onClick={() => setSelectedChannel('email')}
                                    className={`flex min-h-[84px] w-full items-center gap-3 rounded-xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 ${
                                        selectedChannel === 'email'
                                            ? 'border-brand bg-red-50'
                                            : 'border-gray-200 bg-white hover:border-red-200'
                                    }`}
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-brand">
                                        <Mail className="h-5 w-5" aria-hidden="true" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-base font-bold leading-6 text-gray-950">
                                            Por correo
                                        </span>
                                        <span className="mt-1 block break-all text-sm leading-5 text-gray-600">
                                            {channels.email || data.email}
                                        </span>
                                    </span>
                                    <span
                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                                            selectedChannel === 'email'
                                                ? 'border-brand bg-brand text-white ring-4 ring-red-100'
                                                : 'border-gray-300'
                                        }`}
                                    >
                                        {selectedChannel === 'email' && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
                                    </span>
                                </button>

                                {channels.whatsapp && (
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={selectedChannel === 'whatsapp'}
                                        onClick={() => setSelectedChannel('whatsapp')}
                                        className={`flex min-h-[84px] w-full items-center gap-3 rounded-xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 ${
                                            selectedChannel === 'whatsapp'
                                                ? 'border-brand bg-red-50'
                                                : 'border-gray-200 bg-white hover:border-red-200'
                                        }`}
                                    >
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                                            <MessageCircle className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-base font-bold leading-6 text-gray-950">
                                                Por WhatsApp
                                            </span>
                                            <span className="mt-1 block text-sm leading-5 text-gray-600">
                                                {channels.whatsapp}
                                            </span>
                                        </span>
                                        <span
                                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                                                selectedChannel === 'whatsapp'
                                                    ? 'border-brand bg-brand text-white ring-4 ring-red-100'
                                                    : 'border-gray-300'
                                            }`}
                                        >
                                            {selectedChannel === 'whatsapp' && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
                                        </span>
                                    </button>
                                )}
                            </div>
                            </div>
                            <Button
                                type="button"
                                fullWidth
                                size="lg"
                                loading={otpProcessing}
                                loadingText="Enviando código..."
                                disabled={otpProcessing}
                                onClick={sendCode}
                                className="mt-5 min-h-[52px] text-base"
                            >
                                Enviar código
                            </Button>
                            <p className="mt-3 text-sm leading-6 text-gray-600">
                                El código vence en 5 minutos. Podrás solicitar otro después de 60 segundos.
                            </p>
                            {canResetPassword && (
                                <button
                                    type="button"
                                    onClick={() => setOtpStep(OTP_STEP.RESET_PASSWORD)}
                                    className="mt-7 min-h-[44px] text-base font-semibold text-red-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
                                >
                                    ¿Desea restablecer su contraseña?
                                </button>
                            )}

                            <button
                                type="button"
                                className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
                                onClick={() => setOtpStep(OTP_STEP.LOGIN)}
                            >
                                <ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión
                            </button>
                        </div>
                    )}

                    {otpStep === OTP_STEP.RESET_PASSWORD && canResetPassword && (
                        <div className="text-center">
                                <div className="mt-7 rounded-xl border border-gray-200 bg-gray-50 p-4 text-left">
                                    <div className="mb-4 flex items-start gap-3">
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-800 text-white">
                                            <Lock className="h-4 w-4" aria-hidden="true" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-bold text-gray-950">Restablecer su contraseña</h2>
                                            <p className="mt-1 text-sm leading-5 text-gray-600">Recibirá un enlace en este correo:</p>
                                        </div>
                                    </div>
                                    <p className="mb-4 break-all rounded-xl bg-white px-3 py-2 text-center text-base font-semibold text-gray-800 ring-1 ring-gray-200">
                                            {channels.email || data.email}
                                    </p>
                                    <button
                                        type="button"
                                        disabled={resetProcessing}
                                        onClick={sendPasswordReset}
                                        className="inline-flex min-h-[52px] w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-800 transition-colors hover:border-brand hover:text-brand-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 disabled:opacity-60"
                                    >
                                        {resetProcessing ? 'Enviando enlace...' : 'Restablecer contraseña'}
                                    </button>
                                    <p className="mt-3 text-sm leading-6 text-gray-600">
                                        Enviaremos un enlace a su correo para restablecer la contraseña si la cuenta está registrada.
                                    </p>
                                </div>

                            <button
                                type="button"
                                className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-brand-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
                                onClick={() => setOtpStep(OTP_STEP.LOGIN)}
                            >
                                <ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión
                            </button>
                        </div>
                    )}

                    {/* ==========================
                        CÓDIGO ENVIADO
                    ========================== */}
                    {otpStep === OTP_STEP.VERIFY && (
                        <div className="text-center">
                            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                                {selectedChannel === 'email' ? (
                                    <Mail className="h-7 w-7 text-slate-700" aria-hidden="true" />
                                ) : (
                                    <MessageCircle className="h-7 w-7 text-slate-700" aria-hidden="true" />
                                )}
                            </div>
                            <h1 className="text-2xl font-bold text-gray-900">
                                Ingrese el código
                            </h1>
                            <p className="mt-3 text-sm leading-6 text-gray-600">
                                Si la cuenta está registrada, recibirá 6 dígitos en:
                            </p>
                            {destination && (
                                <p className="mt-1 break-all text-sm font-semibold text-gray-900">
                                    {destination}
                                </p>
                            )}
                            {/* FORMULARIO OTP */}
                            <form
                                onSubmit={verifyCode}
                                className="mt-5"
                            >
                                <Label className="mb-3 block text-left font-semibold text-gray-900">
                                    Código de 6 dígitos
                                </Label>
                                <OtpCodeInput
                                    value={otpDigits}
                                    onChange={setOtpDigits}
                                    disabled={
                                        otpProcessing ||
                                        secondsLeft === 0
                                    }
                                />
                                {/* CONTADOR */}
                                <div
                                    className="mt-5 rounded-lg bg-gray-50 px-4 py-3"
                                    aria-live="polite"
                                >
                                    {secondsLeft > 0 ? (
                                        <div className="flex items-center justify-center gap-2">
                                            <Clock3
                                                className="h-5 w-5 text-brand"
                                                aria-hidden="true"
                                            />
                                            <p className="text-sm text-gray-700">
                                                El código vence en{' '}
                                                <span className="font-bold text-brand">
                                                    {formatTime(secondsLeft)}
                                                </span>
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="text-sm font-semibold text-red-600">
                                            El código expiró.
                                            Solicite uno nuevo.
                                        </p>
                                    )}
                                </div>
                                {/* VERIFICAR */}
                                <Button
                                    type="submit"
                                    fullWidth
                                    size="lg"
                                    loading={otpProcessing}
                                    loadingText="Verificando..."
                                    disabled={
                                        otpProcessing ||
                                        secondsLeft === 0 ||
                                        otpDigits.join('').length !== 6
                                    }
                                    className="relative mt-5 px-5"
                                >
                                    Verificar código
                                    {!otpProcessing && (
                                        <ArrowRight
                                            className="absolute right-5 h-5 w-5"
                                            aria-hidden="true"
                                        />
                                    )}
                                </Button>
                            </form>
                            {/* REENVÍO */}
                            <div className="mt-5 border-t border-gray-200 pt-4">
                                <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                                    <RefreshCw
                                        className="h-4 w-4 text-brand"
                                        aria-hidden="true"
                                    />
                                    <span className="text-gray-600">
                                        ¿No recibiste el código?
                                    </span>
                                    <button
                                        type="button"
                                        disabled={
                                            resendSeconds > 0 ||
                                            otpProcessing
                                        }
                                        onClick={resendCode}
                                        className="font-semibold text-brand transition-colors hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {resendSeconds > 0
                                            ? `Reenviar en ${resendSeconds} s`
                                            : 'Reenviar código'}
                                    </button>
                                </div>
                            </div>
                            {/* REGRESAR */}
                            <button
                                type="button"
                                disabled={otpProcessing}
                                className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm font-medium text-gray-600 hover:text-brand-dark disabled:opacity-60"
                                onClick={changeChannel}
                            >
                                <ArrowLeft
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                />
                                Cambiar método de envío
                            </button>
                        </div>
                    )}
                </AuthCard>
            </AuthLayout>
        </>
    );
}
