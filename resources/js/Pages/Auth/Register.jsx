import React, { useEffect, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';

const privacyPolicyUrl = 'https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf';
const termsUrl = 'https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf';

const inputBaseClass =
  'w-full px-4 py-3 bg-[#F5F5F5] border border-transparent rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500';

const selectBaseClass =
  'w-full px-4 py-3 bg-[#F5F5F5] border border-transparent rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900';

const parentescoOptions = [
  { value: '1', label: 'Padre' },
  { value: '2', label: 'Madre' },
  { value: '3', label: 'Apoderado' },
  { value: '4', label: 'Tutor(a)' },
  { value: '5', label: 'Abuelo(a)' },
  { value: '6', label: 'Abuela' },
  { value: '7', label: 'Tío(a)' },
  { value: '8', label: 'Tía' },
  { value: '9', label: 'Hermano(a)' },
  { value: '10', label: 'Hermana' },
  { value: '11', label: 'Otro' },
];

const countryCodes = [
  { code: '51', label: 'Perú (+51)' },
  { code: '57', label: 'Colombia (+57)' },
  { code: '593', label: 'Ecuador (+593)' },
  { code: '591', label: 'Bolivia (+591)' },
  { code: '56', label: 'Chile (+56)' },
  { code: '54', label: 'Argentina (+54)' },
  { code: '52', label: 'México (+52)' },
  { code: '58', label: 'Venezuela (+58)' },
  { code: '595', label: 'Paraguay (+595)' },
  { code: '598', label: 'Uruguay (+598)' },
  { code: '506', label: 'Costa Rica (+506)' },
  { code: '507', label: 'Panamá (+507)' },
  { code: '1', label: 'EE.UU. / Canadá (+1)' },
  { code: '34', label: 'España (+34)' },
  { code: '55', label: 'Brasil (+55)' },
];

const STEP2_ERROR_KEYS = [
  'password',
  'password_confirmation',
  'privacy_policy_accepted',
  'terms_accepted',
  'marketing_accepted',
];

function RequiredLabel({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-medium text-gray-700 mb-1.5">
      {children}
      <span className="text-[#D32F2F]">*</span>
    </label>
  );
}

function StepIndicator({ currentStep }) {
  return (
    <div className="flex items-center justify-center gap-0 mb-8" aria-label={`Paso ${currentStep} de 2`}>
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
          currentStep >= 1 ? 'bg-[#E53935] text-white' : 'bg-gray-200 text-gray-500'
        }`}
      >
        1
      </div>
      <div
        className={`h-0.5 w-16 sm:w-24 ${currentStep >= 2 ? 'bg-[#E53935]' : 'bg-gray-200'}`}
        aria-hidden
      />
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
          currentStep >= 2 ? 'bg-[#E53935] text-white' : 'bg-gray-200 text-gray-500'
        }`}
      >
        2
      </div>
    </div>
  );
}

function PromoPanel() {
  return (
    <div
      className="relative hidden lg:flex lg:w-1/2 min-h-screen bg-cover bg-center order-2"
      style={{ backgroundImage: "url('/imgs/login-hero.jpg')" }}
    >
    </div>
  );
}

function getPasswordChecks(password) {
  return {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
  };
}

function isPasswordValid(password) {
  const checks = getPasswordChecks(password);
  return checks.minLength && checks.hasUppercase;
}

function PasswordRequirements() {
  return (
    <p className="mt-2 text-xs text-gray-500">
      Tu contraseña debe cumplir: mínimo 8 caracteres y al menos una letra mayúscula.
    </p>
  );
}

function PasswordToggleButton({ show, onToggle, id }) {
  return (
    <button
      type="button"
      id={id}
      onClick={onToggle}
      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 transition-colors duration-200"
      aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
    >
      {show ? (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )}
    </button>
  );
}

export default function Register() {
  const { data, setData, post, processing, errors, reset } = useForm({
    name: '',
    email: '',
    phone_country_code: '51',
    phone: '',
    tipo_doc: '',
    dni: '',
    parentesco: '',
    password: '',
    password_confirmation: '',
    privacy_policy_accepted: false,
    terms_accepted: false,
    marketing_accepted: false,
  });

  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [step1Errors, setStep1Errors] = useState({});
  const [step2Errors, setStep2Errors] = useState({});

  // Si Laravel devuelve errores, mostrar el paso que corresponda.
  useEffect(() => {
    const keys = Object.keys(errors);
    if (keys.length === 0) return;

    const hasStep1Error = keys.some((key) => !STEP2_ERROR_KEYS.includes(key));
    if (hasStep1Error) {
      setStep(1);
    } else {
      setStep(2);
    }
  }, [errors]);

  const validateStep1 = () => {
    const next = {};

    if (!data.name.trim()) {
      next.name = 'Ingresa tu nombre completo.';
    }
    if (!data.email.trim()) {
      next.email = 'Ingresa tu correo electrónico.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      next.email = 'El correo no tiene un formato válido.';
    }
    if (!data.tipo_doc) {
      next.tipo_doc = 'Selecciona el tipo de documento.';
    }
    if (!data.dni.trim()) {
      next.dni = 'Ingresa tu documento de identidad.';
    } else if (!/^\d+$/.test(data.dni)) {
      next.dni = 'El documento solo debe contener números.';
    }
    if (!data.parentesco) {
      next.parentesco = 'Selecciona el parentesco con el alumno.';
    }
    if (!data.phone.trim()) {
      next.phone = 'Ingresa tu número de teléfono.';
    } else if (!/^\d{6,15}$/.test(data.phone)) {
      next.phone = 'El teléfono debe tener entre 6 y 15 dígitos.';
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
      setStep2Errors({ password: 'Contraseña incorrecta.' });
      return;
    }

    setStep2Errors({});
    post(route('register'), {
      onFinish: () => reset('password', 'password_confirmation'),
    });
  };

  const fieldError = (field) => errors[field] || step1Errors[field];
  const step2FieldError = (field) => errors[field] || step2Errors[field];
  const canCreateAccount = data.privacy_policy_accepted && data.terms_accepted;

  return (
    <>
      <Head title="Registro" />

      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Formulario (izquierda en desktop) */}
        <div className="flex-1 lg:w-1/2 min-h-screen bg-[#F9F7F2] flex flex-col items-center justify-center px-4 py-10 order-1">
          <div className="w-full max-w-[640px]">
            <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] px-6 py-8 sm:px-10 sm:py-10">
              <form onSubmit={submit}>
                <div className="flex justify-center mb-4">
                  <img src="/imgs/logo-viajesroxana-min.png" alt="Viajes Roxana" className="h-14 w-auto" />
                </div>

                <h1 className="text-center text-xl font-bold text-[#D32F2F] tracking-wide uppercase">Registro</h1>
                <p className="text-center text-sm text-gray-600 mt-2 mb-6">
                  Completa tus datos para crear tu cuenta.
                </p>

                <StepIndicator currentStep={step} />

                {step === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <RequiredLabel htmlFor="name">Nombre completo</RequiredLabel>
                        <input
                          id="name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          placeholder="Ej. Leonardo Quispe Jupanqui"
                          value={data.name}
                          onChange={(e) => setData('name', e.target.value)}
                          className={inputBaseClass}
                        />
                        {fieldError('name') && <div className="text-sm text-red-600 mt-1">{fieldError('name')}</div>}
                      </div>

                      <div>
                        <RequiredLabel htmlFor="email">Correo electrónico</RequiredLabel>
                        <input
                          id="email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="Ej. tucorreo@gmail.com"
                          value={data.email}
                          onChange={(e) => setData('email', e.target.value)}
                          className={inputBaseClass}
                        />
                        {fieldError('email') && <div className="text-sm text-red-600 mt-1">{fieldError('email')}</div>}
                      </div>

                      <div>
                        <RequiredLabel htmlFor="tipo_doc">Tipo de documento</RequiredLabel>
                        <select
                          id="tipo_doc"
                          name="tipo_doc"
                          value={data.tipo_doc}
                          onChange={(e) => setData('tipo_doc', e.target.value)}
                          className={selectBaseClass}
                        >
                          <option value="" disabled>
                            Selecciona una opción
                          </option>
                          <option value="1">DNI</option>
                          <option value="2">Carnet de extranjería</option>
                          <option value="3">Pasaporte</option>
                        </select>
                        {fieldError('tipo_doc') && <div className="text-sm text-red-600 mt-1">{fieldError('tipo_doc')}</div>}
                      </div>

                      <div>
                        <RequiredLabel htmlFor="dni">Documento de identidad</RequiredLabel>
                        <input
                          id="dni"
                          name="dni"
                          type="text"
                          autoComplete="off"
                          placeholder="Ej. 716555501"
                          value={data.dni}
                          inputMode="numeric"
                          onChange={(e) => setData('dni', e.target.value.replace(/\D/g, ''))}
                          className={inputBaseClass}
                        />
                        {fieldError('dni') && <div className="text-sm text-red-600 mt-1">{fieldError('dni')}</div>}
                      </div>

                      <div>
                        <RequiredLabel htmlFor="parentesco">Parentesco con alumno</RequiredLabel>
                        <select
                          id="parentesco"
                          name="parentesco"
                          value={data.parentesco}
                          onChange={(e) => setData('parentesco', e.target.value)}
                          className={selectBaseClass}
                        >
                          <option value="" disabled>
                            Selecciona una opción
                          </option>
                          {parentescoOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {fieldError('parentesco') && (
                          <div className="text-sm text-red-600 mt-1">{fieldError('parentesco')}</div>
                        )}
                      </div>

                      <div>
                        <RequiredLabel htmlFor="phone">Teléfono</RequiredLabel>
                        <div className="flex gap-2">
                          <div className="relative w-[5.25rem] shrink-0">
                            <select
                              id="phone_country_code"
                              name="phone_country_code"
                              value={data.phone_country_code}
                              onChange={(e) => setData('phone_country_code', e.target.value)}
                              className={`${selectBaseClass} w-full text-sm text-transparent`}
                            >
                              {countryCodes.map((country) => (
                                <option key={country.code} value={country.code} className="text-gray-900">
                                  {country.label}
                                </option>
                              ))}
                            </select>
                            <span
                              className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-gray-900"
                              aria-hidden
                            >
                              +{data.phone_country_code}
                            </span>
                          </div>
                          <input
                            id="phone"
                            name="phone"
                            type="tel"
                            autoComplete="tel-national"
                            placeholder="Ej. 987999987"
                            value={data.phone}
                            inputMode="numeric"
                            maxLength={15}
                            onChange={(e) => setData('phone', e.target.value.replace(/\D/g, '').slice(0, 15))}
                            className={`${inputBaseClass} flex-1 min-w-0`}
                          />
                        </div>
                        {fieldError('phone_country_code') && (
                          <div className="text-sm text-red-600 mt-1">{fieldError('phone_country_code')}</div>
                        )}
                        {fieldError('phone') && <div className="text-sm text-red-600 mt-1">{fieldError('phone')}</div>}
                      </div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={handleContinue}
                        className="px-8 py-3 bg-[#E53935] hover:bg-[#D32F2F] text-white font-semibold rounded-xl transition-colors duration-200"
                      >
                        Continuar
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div>
                      <RequiredLabel htmlFor="password">Ingresa tu contraseña</RequiredLabel>
                      <div className="relative">
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          placeholder="Ingresa tu contraseña"
                          value={data.password}
                          onChange={(e) => {
                            setData('password', e.target.value);
                            if (step2Errors.password) setStep2Errors({});
                          }}
                          className={`${inputBaseClass} pr-12`}
                        />
                        <PasswordToggleButton show={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                      </div>
                      <PasswordRequirements />
                      {step2FieldError('password') && (
                        <div className="text-sm text-red-600 mt-1">{step2FieldError('password')}</div>
                      )}
                    </div>

                    <div>
                      <RequiredLabel htmlFor="password_confirmation">Repite tu contraseña</RequiredLabel>
                      <div className="relative">
                        <input
                          id="password_confirmation"
                          name="password_confirmation"
                          type={showPasswordConfirmation ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          placeholder="Repite tu contraseña"
                          value={data.password_confirmation}
                          onChange={(e) => {
                            setData('password_confirmation', e.target.value);
                            if (step2Errors.password) setStep2Errors({});
                          }}
                          className={`${inputBaseClass} pr-12`}
                        />
                        <PasswordToggleButton
                          show={showPasswordConfirmation}
                          onToggle={() => setShowPasswordConfirmation((s) => !s)}
                        />
                      </div>
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="flex items-start gap-3">
                        <input
                          id="privacy_policy_accepted"
                          name="privacy_policy_accepted"
                          type="checkbox"
                          required
                          checked={data.privacy_policy_accepted}
                          onChange={(e) => setData('privacy_policy_accepted', e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                        />
                        <label htmlFor="privacy_policy_accepted" className="text-sm text-gray-700 leading-relaxed">
                          Acepto la{' '}
                          <a
                            href={privacyPolicyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[#D32F2F] underline hover:text-red-700"
                          >
                            Política de Privacidad
                          </a>{' '}
                          y el tratamiento de mis datos personales
                          <span className="text-[#D32F2F]">*</span>
                        </label>
                      </div>
                      {errors.privacy_policy_accepted && (
                        <div className="text-sm text-red-600">{errors.privacy_policy_accepted}</div>
                      )}

                      <div className="flex items-start gap-3">
                        <input
                          id="terms_accepted"
                          name="terms_accepted"
                          type="checkbox"
                          required
                          checked={data.terms_accepted}
                          onChange={(e) => setData('terms_accepted', e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                        />
                        <label htmlFor="terms_accepted" className="text-sm text-gray-700 leading-relaxed">
                          He leído y acepto los{' '}
                          <a
                            href={termsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[#D32F2F] underline hover:text-red-700"
                          >
                            Términos y Condiciones
                          </a>{' '}
                          de uso
                          <span className="text-[#D32F2F]">*</span>
                        </label>
                      </div>
                      {errors.terms_accepted && <div className="text-sm text-red-600">{errors.terms_accepted}</div>}

                      <div className="flex items-start gap-3">
                        <input
                          id="marketing_accepted"
                          name="marketing_accepted"
                          type="checkbox"
                          checked={data.marketing_accepted}
                          onChange={(e) => setData('marketing_accepted', e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                        />
                        <label htmlFor="marketing_accepted" className="text-sm text-gray-700 leading-relaxed">
                          Deseo recibir novedades, ofertas y comunicaciones comerciales.
                        </label>
                      </div>
                      {errors.marketing_accepted && (
                        <div className="text-sm text-red-600">{errors.marketing_accepted}</div>
                      )}
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gray-400 hover:bg-gray-500 text-white font-medium rounded-xl transition-colors duration-200"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                        </svg>
                        Volver
                      </button>
                      <button
                        type="submit"
                        disabled={processing || !canCreateAccount}
                        className="px-8 py-3 bg-[#E53935] hover:bg-[#D32F2F] focus:ring-4 focus:ring-red-200 text-white font-bold rounded-xl uppercase tracking-wide transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                      >
                        {processing ? (
                          <>
                            <svg
                              className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                            Creando cuenta...
                          </>
                        ) : (
                          'Crear cuenta'
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>

            <p className="text-center text-sm text-gray-600 mt-6">
              ¿Ya tienes una cuenta?{' '}
              <Link
                href={route('login')}
                className="text-[#D32F2F] font-bold hover:text-red-700 hover:underline transition-colors duration-200"
              >
                Inicia sesión
              </Link>
            </p>
          </div>
        </div>

        <PromoPanel />
      </div>
    </>
  );
}
