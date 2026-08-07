import { useEffect, useState } from "react";
import { Head, useForm } from "@inertiajs/react";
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

const requirementItems = [
    { key: "minLength", label: "Mínimo 8 caracteres" },
    { key: "hasUppercase", label: "Al menos una letra mayúscula" },
    { key: "hasNumber", label: "Al menos un número" },
];

function RequirementCheckIcon({ met }) {
    if (met) {
        return (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-4 w-4 shrink-0 text-emerald-500"
                aria-hidden="true"
            >
                <path
                    fillRule="evenodd"
                    d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.25a1 1 0 0 1-1.414 0l-3.25-3.25a1 1 0 1 1 1.414-1.414l2.543 2.543 6.543-6.543a1 1 0 0 1 1.414 0Z"
                    clipRule="evenodd"
                />
            </svg>
        );
    }

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4 shrink-0 text-red-500"
            aria-hidden="true"
        >
            <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 0 1 1.414 0L10 8.586l4.293-4.293a1 1 0 1 1 1.414 1.414L11.414 10l4.293 4.293a1 1 0 0 1-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 0 1-1.414-1.414L8.586 10 4.293 5.707a1 1 0 0 1 0-1.414Z"
                clipRule="evenodd"
            />
        </svg>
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

const UserOutlineIcon = ({ className = iconClass }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
    >
        <path
            d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const ShieldCheckIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5 shrink-0 text-brand"
        aria-hidden="true"
    >
        <path
            d="M12 3 19 6v5c0 4.6-2.9 8.5-7 10-4.1-1.5-7-5.4-7-10V6l7-3Z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />

        <path
            d="m8.75 12 2.1 2.1 4.4-4.4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);



const MailOutlineIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className={iconClass}
        aria-hidden="true"
    >
        <path
            d="M4 7.5A2.5 2.5 0 0 1 6.5 5h13A2.5 2.5 0 0 1 22 7.5v9A2.5 2.5 0 0 1 19.5 19h-13A2.5 2.5 0 0 1 4 16.5v-9Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
        />
        <path
            d="m5 7.5 7 5.25L19 7.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const IdCardOutlineIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className={iconClass}
        aria-hidden="true"
    >
        <path
            d="M7.5 5.25h9A2.25 2.25 0 0 1 18.75 7.5v9A2.25 2.25 0 0 1 16.5 18.75h-9A2.25 2.25 0 0 1 5.25 16.5v-9A2.25 2.25 0 0 1 7.5 5.25Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
        />
        <path
            d="M9 10.5h6M9 13.5h4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
        />
    </svg>
);

const LockOutlineIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className={iconClass}
        aria-hidden="true"
    >
        <path
            d="M7.5 10.5V8.25a4.5 4.5 0 1 1 9 0V10.5M6 10.5h12A1.5 1.5 0 0 1 19.5 12v7.5A1.5 1.5 0 0 1 18 21H6a1.5 1.5 0 0 1-1.5-1.5V12A1.5 1.5 0 0 1 6 10.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const PhoneOutlineIcon = () => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        className={iconClass}
        aria-hidden="true"
    >
        <path
            d="M6.75 4.5h3.75l1.5 4.5-2.25 1.5c1.17 2.34 3.06 4.23 5.4 5.4l1.5-2.25 4.5 1.5v3.75c0 .83-.67 1.5-1.5 1.5C10.29 22.5 1.5 13.71 1.5 4.5c0-.83.67-1.5 1.5-1.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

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


export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm({
        name: "",
        email: "",
        phone_country_code: "51",
        phone: "",
        tipo_doc: "",
        dni: "",
        parentesco: "",
        password: "",
        password_confirmation: "",
        privacy_policy_accepted: false,
        terms_accepted: false,
        marketing_accepted: false,
    });

    const [step, setStep] = useState(1);
    const [step1Errors, setStep1Errors] = useState({});
    const [step2Errors, setStep2Errors] = useState({});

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
        }
    };

    const submit = (e) => {
        e.preventDefault();
        if (step !== 2) return;

        const passwordInvalid =
            !data.password.trim() ||
            !isPasswordValid(data.password) ||
            data.password !== data.password_confirmation;

        if (passwordInvalid) {
            setStep2Errors({ password: "Contraseña incorrecta." });
            return;
        }

        setStep2Errors({});
        post(route("register"), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    const fieldError = (field) => errors[field] || step1Errors[field];
    const step2FieldError = (field) => errors[field] || step2Errors[field];
    const canCreateAccount =
        data.privacy_policy_accepted && data.terms_accepted;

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
                                            <UserOutlineIcon className="h-5 w-5 shrink-0" />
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
                                    <div>
                                        <FieldLabel
                                            htmlFor="name"
                                            required
                                            icon={<UserOutlineIcon />}
                                        >
                                            Nombre completo
                                        </FieldLabel>
                                        <Input
                                            id="name"
                                            name="name"
                                            type="text"
                                            autoComplete="name"
                                            placeholder="Ej. Leonardo Quispe Jupanqui"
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
                                            icon={<MailOutlineIcon />}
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
                                            htmlFor="tipo_doc"
                                            required
                                            icon={<IdCardOutlineIcon />}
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
                                            icon={<IdCardOutlineIcon />}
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

                                    <div>
                                        <FieldLabel
                                            htmlFor="parentesco"
                                            required
                                            icon={<UserOutlineIcon />}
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
                                            htmlFor="phone"
                                            required
                                            icon={<PhoneOutlineIcon />}
                                        >
                                            Teléfono
                                        </FieldLabel>
                                        <div className="flex gap-2">
                                            <div className="relative w-[5.25rem] shrink-0">
                                                <Select
                                                    id="phone_country_code"
                                                    name="phone_country_code"
                                                    value={
                                                        data.phone_country_code
                                                    }
                                                    onChange={(e) =>
                                                        setData(
                                                            "phone_country_code",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="w-full text-sm text-transparent"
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
                                                                className="text-gray-900"
                                                            >
                                                                {country.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </Select>
                                                <span
                                                    className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray-900"
                                                    aria-hidden
                                                >
                                                    +{data.phone_country_code}
                                                </span>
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
                                                    setData(
                                                        "phone",
                                                        e.target.value
                                                            .replace(/\D/g, "")
                                                            .slice(0, 15),
                                                    )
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
                                            <ShieldCheckIcon className="h-5 w-5 shrink-0" />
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
                                        icon={<LockOutlineIcon />}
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
                                        icon={<LockOutlineIcon />}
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
                                            Deseo recibir novedades, ofertas y
                                            comunicaciones comerciales.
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
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            strokeWidth={2}
                                            stroke="currentColor"
                                            className="w-4 h-4"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
                                            />
                                        </svg>
                                        Volver
                                    </Button>
                                    <Button
                                        type="submit"
                                        uppercase
                                        disabled={!canCreateAccount}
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
