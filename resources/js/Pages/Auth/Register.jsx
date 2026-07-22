import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';

export default function Register() {
    const privacyPolicyUrl = 'https://viajesroxana.com/pdfs/politica-de-seguridad-datos.pdf';
    const termsUrl = 'https://viajesroxana.com/pdfs/terminos-condiciones-intranet.pdf';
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

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        phone_country_code: '51',
        phone: '',
        tipo_doc: '1',
        dni: '',
        parentesco: '',
        password: '',
        password_confirmation: '',
        privacy_policy_accepted: false,
        terms_accepted: false,
        marketing_accepted: false,
    });

    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

    const submit = (e) => {
        e.preventDefault();

        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center px-4 py-8">
            <div className="w-full max-w-md">
                {/* Encabezado */}
                <div className="text-center mb-8">
                    <h1 className="text-2xl font-bold text-red-600 mb-2">¡Únete a nuestras aventuras!</h1>
                </div>

                {/* Card */}
                <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
                    <div className="px-8 py-10">
                        <form onSubmit={submit}>
                            {/* Logo */}
                            <div className="flex justify-center mb-8">
                                <img src="/imgs/logo-viajesroxana.png" alt="Viajes Roxana" className="h-12 w-auto" />
                            </div>

                            <div className="text-center text-2xl font-semibold text-gray-800 mb-8">Crear Cuenta</div>

                            {/* Nombre */}
                            <div className="mb-6">
                                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                                    Nombre Completo
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                            <path
                                                fillRule="evenodd"
                                                d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"
                                                clipRule="evenodd"
                                            />
                                        </svg>
                                    </div>
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        autoComplete="name"
                                        required
                                        placeholder="Nombre completo"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                    />
                                </div>
                                {errors.name && <div className="text-sm text-red-600 mt-1">{errors.name}</div>}
                            </div>

                            {/* Email */}
                            <div className="mb-6">
                                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                                    Correo Electrónico
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                            <path d="M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z" />
                                            <path d="M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z" />
                                        </svg>
                                    </div>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        placeholder="correo@ejemplo.com"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                    />
                                </div>
                                {errors.email && <div className="text-sm text-red-600 mt-1">{errors.email}</div>}
                            </div>

                            {/* Teléfono */}
                            <div className="mb-6">
                                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
                                    Teléfono
                                </label>
                                <div className="flex gap-2">
                                    <select
                                        id="phone_country_code"
                                        name="phone_country_code"
                                        required
                                        value={data.phone_country_code}
                                        onChange={(e) => setData('phone_country_code', e.target.value)}
                                        className="w-40 shrink-0 px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900"
                                    >
                                        {countryCodes.map((country) => (
                                            <option key={country.code} value={country.code}>
                                                {country.label}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="relative flex-1">
                                        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                                <path fillRule="evenodd" d="M1.5 4.5a3 3 0 0 1 3-3h1.372c.86 0 1.61.586 1.819 1.42l1.105 4.423a1.875 1.875 0 0 1-.694 1.955l-1.293.97c-.135.101-.164.249-.126.352a11.285 11.285 0 0 0 6.697 6.697c.103.038.25.009.352-.126l.97-1.293a1.875 1.875 0 0 1 1.955-.694l4.423 1.105c.834.209 1.42.959 1.42 1.82V19.5a3 3 0 0 1-3 3h-2.25C8.552 22.5 1.5 15.448 1.5 6.75V4.5Z" clipRule="evenodd" />
                                            </svg>
                                        </div>
                                        <input
                                            id="phone"
                                            name="phone"
                                            type="tel"
                                            autoComplete="tel-national"
                                            required
                                            placeholder="Número sin código de país"
                                            value={data.phone}
                                            inputMode="numeric"
                                            maxLength={15}
                                            onChange={(e) => setData('phone', e.target.value.replace(/\D/g, '').slice(0, 15))}
                                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                        />
                                    </div>
                                </div>
                    
                                {errors.phone_country_code && <div className="text-sm text-red-600 mt-1">{errors.phone_country_code}</div>}
                                {errors.phone && <div className="text-sm text-red-600 mt-1">{errors.phone}</div>}
                            </div>

                            {/* Tipo de documento + Documento */}
                            <div className="mb-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="tipo_doc" className="block text-sm font-medium text-gray-700 mb-2">
                                            Tipo de Documento
                                        </label>
                                        <select
                                            id="tipo_doc"
                                            name="tipo_doc"
                                            required
                                            value={data.tipo_doc}
                                            onChange={(e) => setData('tipo_doc', e.target.value)}
                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900"
                                        >
                                            <option value="1">DNI</option>
                                            <option value="2">CARNET DE EXTRANJERIA</option>
                                            <option value="3">PASAPORTE</option>
                                        </select>
                                        {errors.tipo_doc && <div className="text-sm text-red-600 mt-1">{errors.tipo_doc}</div>}
                                    </div>

                                    <div>
                                        <label htmlFor="dni" className="block text-sm font-medium text-gray-700 mb-2">
                                            Documento de Identidad
                                        </label>
                                        <div className="relative">
                                            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                                    <path d="M3.75 4.5A2.25 2.25 0 0 1 6 2.25h12A2.25 2.25 0 0 1 20.25 4.5v15A2.25 2.25 0 0 1 18 21.75H6a2.25 2.25 0 0 1-2.25-2.25v-15Zm2.25-.75a.75.75 0 0 0-.75.75v15c0 .414.336.75.75.75h12a.75.75 0 0 0 .75-.75v-15a.75.75 0 0 0-.75-.75H6Z" />
                                                    <path d="M8.25 7.5a.75.75 0 0 1 .75-.75h6a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Zm0 3a.75.75 0 0 1 .75-.75h6a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Zm0 3a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 0 1.5H9a.75.75 0 0 1-.75-.75Z" />
                                                </svg>
                                            </div>
                                            <input
                                                id="dni"
                                                name="dni"
                                                type="text"
                                                autoComplete="off"
                                                required
                                                placeholder="Documento de identidad"
                                                value={data.dni}
                                                inputMode="numeric"
                                                onChange={(e) => setData('dni', e.target.value.replace(/\D/g, ''))}
                                                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                            />
                                        </div>
                                        {errors.dni && <div className="text-sm text-red-600 mt-1">{errors.dni}</div>}
                                    </div>
                                </div>
                            </div>

                            {/* Parentesco con el alumno */}
                            <div className="mb-6">
                                <label htmlFor="parentesco" className="block text-sm font-medium text-gray-700 mb-2">
                                    Parentesco con el alumno
                                </label>
                                <select
                                    id="parentesco"
                                    name="parentesco"
                                    required
                                    value={data.parentesco}
                                    onChange={(e) => setData('parentesco', e.target.value)}
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900"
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
                                {errors.parentesco && <div className="text-sm text-red-600 mt-1">{errors.parentesco}</div>}
                            </div>

                            {/* Contraseña */}
                            <div className="mb-6">
                                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                                    Contraseña
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                            <path
                                                fillRule="evenodd"
                                                d="M12 1.5a5.25 5.25 0 0 0-5.25 5.25v3a3 3 0 0 0-3 3v6.75a3 3 0 0 0 3 3h10.5a3 3 0 0 0 3-3v-6.75a3 3 0 0 0-3-3v-3c0-2.9-2.35-5.25-5.25-5.25Zm3.75 8.25v-3a3.75 3.75 0 1 0-7.5 0v3h7.5Z"
                                                clipRule="evenodd"
                                            />
                                        </svg>
                                    </div>

                                    <input
                                        id="password"
                                        name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        required
                                        placeholder="Contraseña"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((s) => !s)}
                                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 transition-colors duration-200"
                                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                    >
                                        {showPassword ? (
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
                                </div>
                                {errors.password && <div className="text-sm text-red-600 mt-1">{errors.password}</div>}
                            </div>

                            {/* Confirmar Contraseña */}
                            <div className="mb-6">
                                <label htmlFor="password_confirmation" className="block text-sm font-medium text-gray-700 mb-2">
                                    Confirmar Contraseña
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-400">
                                            <path
                                                fillRule="evenodd"
                                                d="M12 1.5a5.25 5.25 0 0 0-5.25 5.25v3a3 3 0 0 0-3 3v6.75a3 3 0 0 0 3 3h10.5a3 3 0 0 0 3-3v-6.75a3 3 0 0 0-3-3v-3c0-2.9-2.35-5.25-5.25-5.25Zm3.75 8.25v-3a3.75 3.75 0 1 0-7.5 0v3h7.5Z"
                                                clipRule="evenodd"
                                            />
                                        </svg>
                                    </div>

                                    <input
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        type={showPasswordConfirmation ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        required
                                        placeholder="Confirmar contraseña"
                                        value={data.password_confirmation}
                                        onChange={(e) => setData('password_confirmation', e.target.value)}
                                        className="w-full pl-10 pr-12 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors duration-200 text-gray-900 placeholder-gray-500"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowPasswordConfirmation((s) => !s)}
                                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 transition-colors duration-200"
                                        aria-label={showPasswordConfirmation ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                    >
                                        {showPasswordConfirmation ? (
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
                                </div>
                                {errors.password_confirmation && <div className="text-sm text-red-600 mt-1">{errors.password_confirmation}</div>}
                            </div>

                            {/* Consentimientos */}
                            <div className="mb-6 space-y-3">
                                <div className="flex items-start gap-3 p-2 rounded-xl bg-amber-50 border border-amber-200">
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
                                            className="font-medium text-red-600 underline hover:text-red-700"
                                        >
                                            Política de Privacidad
                                        </a>{' '}
                                        y el tratamiento de mis datos personales<span className="text-red-600">*</span>
                                    </label>
                                </div>
                                {errors.privacy_policy_accepted && <div className="text-sm text-red-600">{errors.privacy_policy_accepted}</div>}

                                <div className="flex items-start gap-3 p-2 rounded-xl bg-amber-50 border border-amber-200">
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
                                            className="font-medium text-red-600 underline hover:text-red-700"
                                        >
                                            Términos y Condiciones
                                        </a>{' '}
                                        de uso<span className="text-red-600">*</span>
                                    </label>
                                </div>
                                {errors.terms_accepted && <div className="text-sm text-red-600">{errors.terms_accepted}</div>}

                                <div className="flex items-start gap-3 p-2 rounded-xl bg-gray-50 border border-gray-200">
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
                                {errors.marketing_accepted && <div className="text-sm text-red-600">{errors.marketing_accepted}</div>}
                            </div>

                            {/* Submit */}
                            <div className="mb-6">
                                <button
                                    type="submit"
                                    disabled={processing || !data.privacy_policy_accepted || !data.terms_accepted}
                                    className="w-full py-3 px-4 bg-red-600 hover:bg-red-700 focus:ring-4 focus:ring-red-300 text-white font-medium rounded-lg text-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                                >
                                    {processing ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Creando cuenta...
                                        </>
                                    ) : (
                                        'Crear Cuenta'
                                    )}
                                </button>
                            </div>

                            <div className="border-t border-gray-200 pt-4">
                                <div className="text-center">
                                    <p className="text-sm text-gray-600">
                                        ¿Ya tienes una cuenta?{' '}
                                        <a href={route('login')} className="text-red-600 hover:text-red-700 font-medium hover:underline transition-colors duration-200">
                                            Inicia sesión
                                        </a>
                                    </p>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
