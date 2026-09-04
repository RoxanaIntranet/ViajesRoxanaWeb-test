import { useEffect, useRef, useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Calendar,
    Check,
    ChevronDown,
    IdCard,
    Lock,
    Mail,
    Phone,
    ShieldCheck,
    User,
    X,
} from "lucide-react";
import AuthCard from "@/Components/auth/AuthCard";
import AuthSecurityBadge from "@/Components/auth/AuthSecurityBadge";
import PasswordInput from "@/Components/auth/PasswordInput";
import StepIndicator from "@/Components/auth/StepIndicator";
import AuthLayout from "@/Layouts/AuthLayout";
import {
    Button,
    Checkbox,
    FormError,
    Input,
    Label,
    Select,
    TextLink,
} from "@/Components/ui";
import { showSuccess, showToast } from "@/utils/swal";

const privacyPolicyUrl =
    "https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf";
const termsUrl =
    "https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf";

const parentescoOptions = [
    { value: "1", label: "Padre" },
    { value: "2", label: "Madre" },
    { value: "3", label: "Apoderado" },
    { value: "4", label: "Tutor(a)" },
    { value: "5", label: "Abuelo(a)" },
    { value: "6", label: "Tío(a)" },
    { value: "7", label: "Hermano(a)" },
    { value: "8", label: "Otros" },
];

// DNI: solo dígitos; carnet y pasaporte: alfanumérico.
const dniPlaceholderByTipoDoc = {
    1: "Ej. 71655501",
    2: "Ej. 001578234",
    3: "Ej. AB1234567",
};

const isNumericDocumentType = (tipoDoc) => tipoDoc === "1";

const countryCodes = [
    { code: "51", label: "Perú (+51)" },
    { code: "57", label: "Colombia (+57)" },
    { code: "593", label: "Ecuador (+593)" },
    { code: "591", label: "Bolivia (+591)" },
    { code: "56", label: "Chile (+56)" },
    { code: "54", label: "Argentina (+54)" },
    { code: "52", label: "México (+52)" },
    { code: "58", label: "Venezuela (+58)" },
    { code: "595", label: "Paraguay (+595)" },
    { code: "598", label: "Uruguay (+598)" },
    { code: "506", label: "Costa Rica (+506)" },
    { code: "507", label: "Panamá (+507)" },
    { code: "1", label: "EE.UU. / Canadá (+1)" },
    { code: "34", label: "España (+34)" },
    { code: "55", label: "Brasil (+55)" },
];

// Códigos más largos primero: 593 no debe confundirse con 59, ni 51 con 5.
const countryCodesByLength = [...countryCodes].sort(
    (a, b) => b.code.length - a.code.length,
);

// Chrome "Información guardada" puede mandar "Perú (+51)", "+51" o el número completo "+51926172467".
function resolveCountryCode(rawValue, fallback = "51") {
    const value = String(rawValue ?? "").trim();
    if (!value) {
        return fallback;
    }

    const exact = countryCodes.find((country) => country.code === value);
    if (exact) {
        return exact.code;
    }

    const fromLabel = countryCodes.find(
        (country) => country.label.toLowerCase() === value.toLowerCase(),
    );
    if (fromLabel) {
        return fromLabel.code;
    }

    for (const country of countryCodesByLength) {
        if (
            value.includes(`(+${country.code})`) ||
            value.includes(`+${country.code}`)
        ) {
            return country.code;
        }
    }

    const digits = value.replace(/\D/g, "");
    const byDigits = countryCodes.find((country) => country.code === digits);
    if (byDigits) {
        return byDigits.code;
    }

    return /^\d{1,4}$/.test(digits) ? digits : fallback;
}

function resolvePhoneAutofill(rawPhone, currentCountryCode) {
    const raw = String(rawPhone ?? "").trim();
    const digits = raw.replace(/\D/g, "");
    const looksInternational = raw.startsWith("+") || raw.includes("(+");

    if (looksInternational && digits.length > 0) {
        for (const country of countryCodesByLength) {
            if (
                digits.startsWith(country.code) &&
                digits.length > country.code.length
            ) {
                return {
                    countryCode: country.code,
                    phone: digits.slice(country.code.length).slice(0, 15),
                };
            }
        }
    }

    return {
        countryCode: currentCountryCode,
        phone: digits.slice(0, 15),
    };
}

const STEP2_ERROR_KEYS = [
    "password",
    "password_confirmation",
    "privacy_policy_accepted",
    "terms_accepted",
    "marketing_accepted",
];

function getPasswordChecks(password) {
    return {
        minLength: password.length >= 8,
        hasUppercase: /[A-Z]/.test(password),
        hasNumber: /\d/.test(password),
    };
}

function isPasswordValid(password) {
    const checks = getPasswordChecks(password);
    return checks.minLength && checks.hasUppercase && checks.hasNumber;
}

// Fecha local YYYY-MM-DD: toISOString() usa UTC y en Perú (UTC-5) puede devolver el día siguiente.
function todayISODate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

const requirementItems = [
    { key: "minLength", label: "Mínimo 8 caracteres" },
    { key: "hasUppercase", label: "Al menos una letra mayúscula" },
    { key: "hasNumber", label: "Al menos un número" },
];

function RequirementCheckIcon({ met }) {
    // Check/X de Lucide: feedback visual de cada regla de contraseña.
    if (met) {
        return (
            <Check
                className="h-4 w-4 shrink-0 text-emerald-500"
                aria-hidden="true"
            />
        );
    }

    return (
        <X className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
    );
}

function PasswordRequirements({ password }) {
    const checks = getPasswordChecks(password);

    return (
        <div className="mt-3">
            <p className="text-sm font-semibold text-gray-900">
                Tu contraseña debe tener:
            </p>
            <ul className="mt-2 space-y-1.5" aria-label="Requisitos de contraseña">
                {requirementItems.map((item) => {
                    const met = checks[item.key];

                    return (
                        <li
                            key={item.key}
                            className="flex items-center gap-2 text-sm text-gray-600"
                        >
                            <RequirementCheckIcon met={met} />
                            <span>{item.label}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

const iconClass = "h-4 w-4 shrink-0";

function FieldLabel({ htmlFor, required, icon, children }) {
    return (
        <Label
            htmlFor={htmlFor}
            required
            className="text-sm font-semibold text-gray-900"
        >
            <span className="inline-flex items-center gap-1.5">
                <span className="text-brand">{icon}</span>
                {children}
            </span>
        </Label>
    );
}


export default function Register({ groupCodeVerified }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        name: "",
        email: "",
        phone_country_code: "51",
        phone: "",
        tipo_doc: "",
        dni: "",
        parentesco: "",
        fecha_nacimiento: "",
        password: "",
        password_confirmation: "",
        privacy_policy_accepted: false,
        terms_accepted: false,
        marketing_accepted: false,
    });
    const groupCodeForm = useForm({
        codigo: "",
    });

    const [step, setStep] = useState(1);
    const [step1Errors, setStep1Errors] = useState({});
    const [step2Errors, setStep2Errors] = useState({});
    const formDataRef = useRef(data);
    formDataRef.current = data;

    const applyCountryCode = (rawValue) => {
        const resolved = resolveCountryCode(
            rawValue,
            formDataRef.current.phone_country_code,
        );
        if (resolved !== formDataRef.current.phone_country_code) {
            setData("phone_country_code", resolved);
        }
    };

    const applyPhone = (rawValue) => {
        const resolved = resolvePhoneAutofill(
            rawValue,
            formDataRef.current.phone_country_code,
        );
        const current = formDataRef.current;

        if (
            resolved.countryCode === current.phone_country_code &&
            resolved.phone === current.phone
        ) {
            return;
        }

        setData((currentData) => ({
            ...currentData,
            phone_country_code: resolved.countryCode,
            phone: resolved.phone,
        }));
    };

    useEffect(() => {
        const keys = Object.keys(errors);
        if (keys.length === 0) return;

        const hasStep1Error = keys.some(
            (key) => !STEP2_ERROR_KEYS.includes(key),
        );
        if (hasStep1Error) {
            setStep(1);
        } else {
            setStep(2);
        }
    }, [errors]);

    // Chrome rellena "Información guardada" en el DOM sin disparar onChange de React.
    useEffect(() => {
        if (step !== 1 || !groupCodeVerified) {
            return undefined;
        }

        const countryEl = document.getElementById("phone_country_code");
        const phoneEl = document.getElementById("phone");

        const syncFromDom = () => {
            if (countryEl?.value) {
                applyCountryCode(countryEl.value);
            }
            if (phoneEl?.value) {
                applyPhone(phoneEl.value);
            }
        };

        const t1 = window.setTimeout(syncFromDom, 50);
        const t2 = window.setTimeout(syncFromDom, 400);
        countryEl?.addEventListener("input", syncFromDom);
        phoneEl?.addEventListener("input", syncFromDom);

        return () => {
            window.clearTimeout(t1);
            window.clearTimeout(t2);
            countryEl?.removeEventListener("input", syncFromDom);
            phoneEl?.removeEventListener("input", syncFromDom);
        };
    }, [step, groupCodeVerified]);

    const validateStep1 = () => {
        const next = {};

        if (!data.name.trim()) {
            next.name = "Ingresa tu nombre completo.";
        }
        if (!data.email.trim()) {
            next.email = "Ingresa tu correo electrónico.";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            next.email = "El correo no tiene un formato válido.";
        }
        if (!data.tipo_doc) {
            next.tipo_doc = "Selecciona el tipo de documento.";
        }
        if (!data.dni.trim()) {
            next.dni = "Ingresa tu documento de identidad.";
        } else if (
            isNumericDocumentType(data.tipo_doc) &&
            !/^\d+$/.test(data.dni)
        ) {
            next.dni = "El documento solo debe contener números.";
        } else if (
            !isNumericDocumentType(data.tipo_doc) &&
            !/^[A-Za-z0-9]+$/.test(data.dni)
        ) {
            next.dni = "El documento solo debe contener letras y números.";
        }
        if (!data.parentesco) {
            next.parentesco = "Selecciona el parentesco con el alumno.";
        }
        if (!data.fecha_nacimiento) {
            next.fecha_nacimiento = "Ingresa tu fecha de nacimiento.";
        } else if (data.fecha_nacimiento >= todayISODate()) {
            next.fecha_nacimiento =
                "La fecha de nacimiento debe ser anterior a hoy.";
        } else if (data.fecha_nacimiento <= "1900-01-01") {
            next.fecha_nacimiento = "La fecha de nacimiento no es válida.";
        }
        if (!data.phone.trim()) {
            next.phone = "Ingresa tu número de teléfono.";
        } else if (!/^\d{6,15}$/.test(data.phone)) {
            next.phone = "El teléfono debe tener entre 6 y 15 dígitos.";
        }

        setStep1Errors(next);
        return Object.keys(next).length === 0;
    };

    const handleContinue = (e) => {
        e.preventDefault();
        if (validateStep1()) {
            setStep1Errors({});
            setStep(2);
            showSuccess(
                "¡Datos guardados correctamente!",
                "Hemos guardado tu información. Continuemos con el siguiente paso.",
            );
        } else {
            showToast(
                "Hay campos incompletos",
                "error",
                "top-end",
                "Revisa los campos marcados en rojo e inténtalo de nuevo.",
            );
        }
    };

    const validateStep2 = () => {
        const password = data.password.trim();
        const confirmation = data.password_confirmation.trim();

        // 1) Campos vacíos de contraseña
        if (!password || !confirmation) {
            setStep2Errors({
                password: "Ingresa tu contraseña.",
                password_confirmation: "Repite tu contraseña.",
            });
            showToast(
                "Campos incompletos",
                "error",
                "top-end",
                "Asegúrate de rellenar los campos de contraseña.",
            );
            return false;
        }

        // 2) Contraseña no cumple reglas
        if (!isPasswordValid(password)) {
            setStep2Errors({
                password: "Contraseña insegura.",
            });
            showToast(
                "Contraseña insegura",
                "error",
                "top-end",
                "Asegúrate de que tenga al menos 8 caracteres, al menos un número y una letra mayúscula.",
            );
            return false;
        }

        // 3) Confirmación distinta
        if (password !== confirmation) {
            setStep2Errors({
                password_confirmation: "Las contraseñas no coinciden.",
            });
            showToast(
                "Las contraseñas no coinciden",
                "error",
                "top-end",
                "Verifica que ambos campos de contraseña sean idénticos.",
            );
            return false;
        }

        // 4) Consentimientos obligatorios
        if (!data.privacy_policy_accepted || !data.terms_accepted) {
            showToast(
                "Términos requeridos",
                "error",
                "top-end",
                "Debes aceptar la Política de Privacidad y los Términos de uso para continuar.",
            );
            return false;
        }

        setStep2Errors({});
        return true;
    };

    const submit = (e) => {
        e.preventDefault();
        if (step !== 2) return;

        if (!validateStep2()) return;
        post(route("register"), {
            onFinish: () => reset("password", "password_confirmation"),
            onError: (errs) => {
                // Datos ya registrados (email, DNI o teléfono unique)
                if (
                    Object.keys(errs).some((key) =>
                        ["email", "dni", "phone"].includes(key),
                    )
                ) {
                    showToast(
                        "No se pudo completar el registro",
                        "error",
                        "top-end",
                        "Algunos datos ingresados ya se encuentran registrados.",
                    );
                } else if (
                    Object.keys(errs).some((key) => STEP2_ERROR_KEYS.includes(key))
                ) {
                    // Errores típicos del paso 2 (password/confirmación/aceptación)
                    showToast(
                        "No se pudo completar el registro",
                        "error",
                        "top-end",
                        "Revisa que las contraseñas coincidan y acepta los términos requeridos.",
                    );
                }
            },
        }).catch(() => {
            // Fallo de red / servidor sin respuesta de validación
            showToast(
                "Error de conexión",
                "error",
                "top-end",
                "No pudimos procesar tus datos. Inténtalo más tarde.",
            );
        });
    };

    const fieldError = (field) => errors[field] || step1Errors[field];
    const step2FieldError = (field) => errors[field] || step2Errors[field];
    const canCreateAccount =
        data.privacy_policy_accepted && data.terms_accepted;

    const submitGroupCode = (e) => {
        e.preventDefault();

        groupCodeForm.post(route("register.verify-group"), {
            onSuccess: () => {
                showSuccess(
                    "Institución verificada!",
                    "Ya puedes continuar con tu registro.",
                );
            },
            onError: () => {
                showToast(
                    "Código no válido",
                    "error",
                    "top-end",
                    "Código de institución inválido. Verifícalo e inténtalo nuevamente.",
                );
            },
        });
    };

    if (!groupCodeVerified) {
        return (
            <>
                <Head title="Vincula tu institución" />

                <AuthLayout promoPosition="right">
                    <AuthCard>
                        <form onSubmit={submitGroupCode}>
                            <div className="flex justify-center">
                                <img
                                    src="/imgs/logo-viajesroxana-min.png"
                                    alt="Viajes Roxana"
                                    className="h-16 w-auto"
                                />
                            </div>

                            <div className="mt-8 text-center">
                                <h1 className="text-xl font-bold text-gray-800">
                                    Para crear tu cuenta, primero verifiquemos tu institución
                                </h1>
                                <p className="mt-3 text-sm text-gray-500">
                                    Ingresa el código proporcionado por tu institución para continuar con el registro.
                                </p>
                            </div>

                            <div className="mt-8">
                                <Label
                                    htmlFor="codigo"
                                    required
                                    className="text-sm font-semibold text-gray-900"
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="text-brand">
                                            <Building2 className={iconClass} aria-hidden="true" />
                                        </span>
                                        Código de tu institución
                                    </span>
                                </Label>
                    
                                <Input
                                    id="codigo"
                                    name="codigo"
                                    type="text"
                                    autoComplete="off"
                                    required
                                    placeholder="Escribe tu código"
                                    value={groupCodeForm.data.codigo}
                                    onChange={(e) =>
                                        groupCodeForm.setData("codigo", e.target.value)
                                    }
                                />
                                <FormError message={groupCodeForm.errors.codigo} />
                            </div>

                            <Button
                                type="submit"
                                fullWidth
                                loading={groupCodeForm.processing}
                                loadingText="Verificando..."
                                className="mt-6 relative"
                            >
                                <span>Verificar y continuar</span>
                                {!groupCodeForm.processing && (
                                    <ArrowRight
                                        className="absolute right-5 h-4 w-4"
                                        aria-hidden="true"
                                    />
                                )}
                            </Button>
                        </form>

                        <p className="mt-6 text-center text-sm text-gray-600">
                            ¿Ya tienes una cuenta?{" "}
                            <TextLink href={route("login")}>Inicia sesión</TextLink>
                        </p>
                    </AuthCard>
                </AuthLayout>
            </>
        );
    }

    return (
        <>
            <Head title="Registro" />

            <AuthLayout promoPosition="right" maxWidth="md">
                <AuthCard padding="compact">
                    <form onSubmit={submit}>
                        <div className="flex justify-center mb-4">
                            <img
                                src="/imgs/logo-viajesroxana-min.png"
                                alt="Viajes Roxana"
                                className="h-14 w-auto"
                            />
                        </div>

                        <h1 className="text-center text-xl font-bold text-brand-dark tracking-wide uppercase">
                            Registro
                        </h1>
                        <p className="text-center text-sm text-gray-600 mt-2 mb-6">
                            Completa tus datos para crear tu cuenta.
                        </p>

                        <StepIndicator currentStep={step} />

                        {step === 1 && (
                            <div className="space-y-4">
                                <div className="mb-4">
                                    <div className="flex items-start gap-2.5">
                                        <span className="mt-0.5 text-brand">
                                            <User className="h-5 w-5 shrink-0" aria-hidden="true" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-bold text-gray-900">
                                                Información personal
                                            </h2>
                                            <p className="text-sm text-gray-500">
                                                Ingresa tus datos correctamente.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="mt-4 border-b border-gray-200" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="col-span-2">
                                        <FieldLabel
                                            htmlFor="name"
                                            required
                                            icon={<User className={iconClass} aria-hidden="true" />}
                                        >
                                            Nombre completo
                                        </FieldLabel>
                                        <Input
                                            id="name"
                                            name="name"
                                            type="text"
                                            autoComplete="name"
                                            placeholder="Ej. Juan Perez Perez"
                                            value={data.name}
                                            onChange={(e) =>
                                                setData("name", e.target.value)
                                            }
                                        />
                                        <FormError
                                            message={fieldError("name")}
                                        />
                                    </div>

                                    <div>
                                        <FieldLabel
                                            htmlFor="email"
                                            required
                                            icon={<Mail className={iconClass} aria-hidden="true" />}
                                        >
                                            Correo electrónico
                                        </FieldLabel>
                                        <Input
                                            id="email"
                                            name="email"
                                            type="email"
                                            autoComplete="email"
                                            placeholder="Ej. tucorreo@gmail.com"
                                            value={data.email}
                                            onChange={(e) =>
                                                setData("email", e.target.value)
                                            }
                                        />
                                        <FormError
                                            message={fieldError("email")}
                                        />
                                    </div>

                                    <div>
                                        <FieldLabel
                                            htmlFor="parentesco"
                                            required
                                            icon={<User className={iconClass} aria-hidden="true" />}
                                        >
                                            Parentesco con el alumno
                                        </FieldLabel>
                                        <Select
                                            id="parentesco"
                                            name="parentesco"
                                            value={data.parentesco}
                                            onChange={(e) =>
                                                setData(
                                                    "parentesco",
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="" disabled>
                                                Selecciona una opción
                                            </option>
                                            {parentescoOptions.map((option) => (
                                                <option
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </option>
                                            ))}
                                        </Select>
                                        <FormError
                                            message={fieldError("parentesco")}
                                        />
                                    </div>

                                    <div>
                                        <FieldLabel
                                            htmlFor="tipo_doc"
                                            required
                                            icon={<IdCard className={iconClass} aria-hidden="true" />}
                                        >
                                            Tipo de documento
                                        </FieldLabel>
                                        <Select
                                            id="tipo_doc"
                                            name="tipo_doc"
                                            value={data.tipo_doc}
                                            onChange={(e) =>
                                                setData(
                                                    "tipo_doc",
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="" disabled>
                                                Selecciona una opción
                                            </option>
                                            <option value="1">DNI</option>
                                            <option value="2">
                                                Carnet de extranjería
                                            </option>
                                            <option value="3">Pasaporte</option>
                                        </Select>
                                        <FormError
                                            message={fieldError("tipo_doc")}
                                        />
                                    </div>

                                    <div>
                                        <FieldLabel
                                            htmlFor="dni"
                                            required
                                            icon={<IdCard className={iconClass} aria-hidden="true" />}
                                        >
                                            Documento de identidad
                                        </FieldLabel>
                                        <Input
                                            id="dni"
                                            name="dni"
                                            type="text"
                                            autoComplete="off"
                                            placeholder={
                                                dniPlaceholderByTipoDoc[
                                                    data.tipo_doc
                                                ] || "Ingresa tu documento"
                                            }
                                            value={data.dni}
                                            inputMode={
                                                isNumericDocumentType(
                                                    data.tipo_doc,
                                                )
                                                    ? "numeric"
                                                    : "text"
                                            }
                                            onChange={(e) => {
                                                const raw = e.target.value;
                                                setData(
                                                    "dni",
                                                    isNumericDocumentType(
                                                        data.tipo_doc,
                                                    )
                                                        ? raw.replace(/\D/g, "")
                                                        : raw
                                                              .replace(
                                                                  /[^A-Za-z0-9]/g,
                                                                  "",
                                                              )
                                                              .toUpperCase(),
                                                );
                                            }}
                                        />
                                        <FormError
                                            message={fieldError("dni")}
                                        />
                                    </div>

                                    

                                    

                                    {/* Ancho completo: código de país + número ocupan dos columnas. */}
                                    <div >
                                        <FieldLabel
                                            htmlFor="phone"
                                            required
                                            icon={<Phone className={iconClass} aria-hidden="true" />}
                                        >
                                            Teléfono
                                        </FieldLabel>
                                        <div className="flex gap-2">
                                            <div className="relative w-[5.5rem] shrink-0">
                                                {/*
                                                  Select nativo invisible: Chrome Autofill pinta
                                                  fondo y texto en el <select>, y un overlay
                                                  encima deja una sombra. Lo visible es solo
                                                  nuestra caja con +51.
                                                */}
                                                <select
                                                    id="phone_country_code"
                                                    name="vr_phone_dial_code"
                                                    autoComplete="off"
                                                    aria-label="Código de país"
                                                    value={
                                                        data.phone_country_code
                                                    }
                                                    onChange={(e) =>
                                                        applyCountryCode(
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                                                >
                                                    {countryCodes.map(
                                                        (country) => (
                                                            <option
                                                                key={
                                                                    country.code
                                                                }
                                                                value={
                                                                    country.code
                                                                }
                                                            >
                                                                {country.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                <div
                                                    className="pointer-events-none flex items-center justify-between gap-0.5 rounded-input bg-surface-input py-3 pl-3 pr-1.5 text-sm text-gray-900 ring-1 ring-transparent transition-colors duration-200 peer-focus:ring-2 peer-focus:ring-red-500"
                                                    aria-hidden
                                                >
                                                    <span>
                                                        +
                                                        {
                                                            data.phone_country_code
                                                        }
                                                    </span>
                                                    <ChevronDown
                                                        className="h-3.5 w-3.5 shrink-0 text-gray-500"
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                            </div>
                                            <Input
                                                id="phone"
                                                name="phone"
                                                type="tel"
                                                autoComplete="tel-national"
                                                placeholder="Ej. 987999987"
                                                value={data.phone}
                                                inputMode="numeric"
                                                maxLength={15}
                                                onChange={(e) =>
                                                    applyPhone(e.target.value)
                                                }
                                                wrapperClassName="flex-1 min-w-0"
                                            />
                                        </div>
                                        <FormError
                                            message={fieldError(
                                                "phone_country_code",
                                            )}
                                        />
                                        <FormError
                                            message={fieldError("phone")}
                                        />
                                    </div>
                                    <div>
                                        <FieldLabel
                                            htmlFor="fecha_nacimiento"
                                            required
                                            icon={
                                                <Calendar
                                                    className={iconClass}
                                                    aria-hidden="true"
                                                />
                                            }
                                        >
                                            Fecha de nacimiento
                                        </FieldLabel>
                                        <Input
                                            id="fecha_nacimiento"
                                            name="fecha_nacimiento"
                                            type="date"
                                            autoComplete="bday"
                                            min="1900-01-02"
                                            max={todayISODate()}
                                            value={data.fecha_nacimiento}
                                            onChange={(e) =>
                                                setData(
                                                    "fecha_nacimiento",
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <FormError
                                            message={fieldError(
                                                "fecha_nacimiento",
                                            )}
                                        />
                                    </div>
                                </div>

                                <div className="pt-4">
                                    <Button
                                        type="button"
                                        fullWidth
                                        onClick={handleContinue}
                                    >
                                        Continuar
                                    </Button>
                                </div>

                                <AuthSecurityBadge
                                    title="Tu información está segura"
                                    description="Usamos medidas de seguridad para proteger tus datos."
                                />
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="mb-4">
                                    <div className="flex items-start gap-2.5">
                                        <span className="mt-0.5 text-brand">
                                            <ShieldCheck className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-bold text-gray-900">
                                            Seguridad de la cuenta                                            
                                            </h2>
                                            <p className="text-sm text-gray-500">
                                            Crea una contraseña segura para finalizar tu registro                                            </p>
                                        </div>
                                    </div>
                                    <div className="mt-4 border-b border-gray-200" />
                                </div>
                                <div>
                                    <FieldLabel
                                        htmlFor="password"
                                        required
                                        icon={<Lock className={iconClass} aria-hidden="true" />}
                                    >
                                        Ingresa tu contraseña
                                    </FieldLabel>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        autoComplete="new-password"
                                        required
                                        placeholder="Ingresa tu contraseña"
                                        value={data.password}
                                        onChange={(e) => {
                                            setData("password", e.target.value);
                                            if (step2Errors.password)
                                                setStep2Errors({});
                                        }}
                                    />
                                    <PasswordRequirements password={data.password} />
                                    <FormError
                                        message={step2FieldError("password")}
                                    />
                                </div>

                                <div>
                                    <FieldLabel
                                        htmlFor="password_confirmation"
                                        required
                                        icon={<Lock className={iconClass} aria-hidden="true" />}
                                    >
                                        Repite tu contraseña
                                    </FieldLabel>
                                    <PasswordInput
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        autoComplete="new-password"
                                        required
                                        placeholder="Repite tu contraseña"
                                        value={data.password_confirmation}
                                        onChange={(e) => {
                                            setData(
                                                "password_confirmation",
                                                e.target.value,
                                            );
                                            if (step2Errors.password)
                                                setStep2Errors({});
                                        }}
                                    />
                                </div>

                                <div className="space-y-3 pt-2">
                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id="privacy_policy_accepted"
                                            name="privacy_policy_accepted"
                                            required
                                            checked={
                                                data.privacy_policy_accepted
                                            }
                                            onChange={(e) =>
                                                setData(
                                                    "privacy_policy_accepted",
                                                    e.target.checked,
                                                )
                                            }
                                            className="mt-1"
                                        />
                                        <label
                                            htmlFor="privacy_policy_accepted"
                                            className="text-sm text-gray-700 leading-relaxed"
                                        >
                                            Acepto la{" "}
                                            <a
                                                href={privacyPolicyUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-medium text-brand-dark underline hover:text-red-700"
                                            >
                                                Política de Privacidad
                                            </a>{" "}
                                            y el tratamiento de mis datos
                                            personales
                                            <span className="text-brand-dark">
                                                *
                                            </span>
                                        </label>
                                    </div>
                                    <FormError
                                        message={errors.privacy_policy_accepted}
                                    />

                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id="terms_accepted"
                                            name="terms_accepted"
                                            required
                                            checked={data.terms_accepted}
                                            onChange={(e) =>
                                                setData(
                                                    "terms_accepted",
                                                    e.target.checked,
                                                )
                                            }
                                            className="mt-1"
                                        />
                                        <label
                                            htmlFor="terms_accepted"
                                            className="text-sm text-gray-700 leading-relaxed"
                                        >
                                            He leído y acepto los{" "}
                                            <a
                                                href={termsUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-medium text-brand-dark underline hover:text-red-700"
                                            >
                                                Términos y Condiciones
                                            </a>{" "}
                                            de uso
                                            <span className="text-brand-dark">
                                                *
                                            </span>
                                        </label>
                                    </div>
                                    <FormError
                                        message={errors.terms_accepted}
                                    />

                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id="marketing_accepted"
                                            name="marketing_accepted"
                                            checked={data.marketing_accepted}
                                            onChange={(e) =>
                                                setData(
                                                    "marketing_accepted",
                                                    e.target.checked,
                                                )
                                            }
                                            className="mt-1"
                                        />
                                        <label
                                            htmlFor="marketing_accepted"
                                            className="text-sm text-gray-700 leading-relaxed"
                                        >
                                            Quiero recibir promociones y beneficios exclusivos. (OPCIONAL)
                                        </label>
                                    </div>
                                    <FormError
                                        message={errors.marketing_accepted}
                                    />
                                </div>

                                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => setStep(1)}
                                        className="inline-flex items-center gap-2"
                                    >
                                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                        Volver
                                    </Button>
                                    <Button
                                        type="submit"
                                        uppercase
                                        disabled={processing || !canCreateAccount}
                                        loading={processing}
                                        loadingText="Creando cuenta..."
                                    >
                                        Crear cuenta
                                    </Button>
                                </div>
                                <AuthSecurityBadge
                                    title="Tu información está segura"
                                    description="Usamos medidas de seguridad para proteger tus datos."
                                />
                            </div>
                            
                        )}
                    </form>
                </AuthCard>

                <p className="text-center text-sm text-gray-600 mt-6">
                    ¿Ya tienes una cuenta?{" "}
                    <TextLink href={route("login")}>Inicia sesión</TextLink>
                </p>
            </AuthLayout>
        </>
    );
}
