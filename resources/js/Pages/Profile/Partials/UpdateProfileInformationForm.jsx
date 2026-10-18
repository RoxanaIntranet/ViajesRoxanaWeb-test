import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { Transition } from '@headlessui/react';
import { Link, useForm, usePage } from '@inertiajs/react';
import { UserIcon, EnvelopeIcon, PhoneIcon, CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';

export default function UpdateProfileInformation({
    mustVerifyEmail,
    status,
    className = '',
}) {
    const user = usePage().props.auth.user;
    const { data, setData, patch, errors, processing, recentlySuccessful } =
        useForm({
            name: user.name,
            email: user.email,
            phone: user.phone || '',
        });

    const submit = (e) => {
        e.preventDefault();
        patch(route('profile.update'));
    };

    return (
        <section className={`${className} overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm`}>
            <div className="border-b border-slate-100 bg-[#fffaf9] px-5 py-5 sm:px-8 sm:py-6">
                <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600">
                        <UserIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-slate-900">
                            Información del perfil
                        </h2>
                        <p className="mt-1 text-sm leading-5 text-slate-600">
                            Nombre, correo y celular para mantenernos en contacto.
                        </p>
                    </div>
                </div>
            </div>

            <div className="px-5 py-5 sm:px-8 sm:py-7">
                <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5">
                    {/* Campo Nombre */}
                    <div className="space-y-1.5">
                        <InputLabel 
                            htmlFor="name" 
                            value="Nombre completo"
                            className="text-sm font-medium text-gray-700 flex items-center space-x-2"
                        />
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <UserIcon className="h-5 w-5 text-gray-400" />
                            </div>
                            <TextInput
                                id="name"
                                className="mt-1 block min-h-12 w-full rounded-xl border-slate-300 pl-10 text-base shadow-sm focus:border-red-500 focus:ring-red-200"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                                isFocused
                                autoComplete="name"
                                placeholder="Ingrese su nombre completo"
                            />
                        </div>
                        <InputError className="mt-2" message={errors.name} />
                    </div>

                    {/* Campo Email */}
                    <div className="space-y-1.5">
                        <InputLabel 
                            htmlFor="email" 
                            value="Correo electrónico"
                            className="text-sm font-medium text-gray-700 flex items-center space-x-2"
                        />
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                            </div>
                            <TextInput
                                id="email"
                                type="email"
                                className="mt-1 block min-h-12 w-full rounded-xl border-slate-300 pl-10 text-base shadow-sm focus:border-red-500 focus:ring-red-200"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                required
                                autoComplete="username"
                                placeholder="correo@ejemplo.com"
                            />
                        </div>
                        <InputError className="mt-2" message={errors.email} />
                    </div>

                    {/* Campo Celular */}
                    <div className="space-y-1.5">
                        <InputLabel 
                            htmlFor="phone" 
                            value="Número de celular"
                            className="text-sm font-medium text-gray-700 flex items-center space-x-2"
                        />
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <PhoneIcon className="h-5 w-5 text-gray-400" />
                            </div>
                            <TextInput
                                id="phone"
                                type="tel"
                                className="mt-1 block min-h-12 w-full rounded-xl border-slate-300 pl-10 text-base shadow-sm focus:border-red-500 focus:ring-red-200"
                                value={data.phone}
                                onChange={(e) => setData('phone', e.target.value)}
                                required
                                autoComplete="tel"
                                placeholder="Ej.: 987 654 321"
                            />
                        </div>
                        <InputError className="mt-2" message={errors.phone} />
                    </div>

                    {/* Verificación de email mejorada */}
                    {mustVerifyEmail && user.email_verified_at === null && (
                        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
                            <div className="flex items-start space-x-3">
                                <div className="flex-shrink-0">
                                    <ExclamationTriangleIcon className="h-5 w-5 text-amber-600" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm text-amber-800 mb-2">
                                        Su dirección de correo electrónico no está verificada.
                                    </p>
                                    <Link
                                        href={route('verification.send')}
                                        method="post"
                                        as="button"
                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1"
                                    >
                                        Reenviar email de verificación
                                    </Link>
                                </div>
                            </div>
                            
                            {status === 'verification-link-sent' && (
                                <Transition
                                    show={true}
                                    enter="transition-all ease-out duration-300"
                                    enterFrom="opacity-0 transform translate-y-2"
                                    enterTo="opacity-100 transform translate-y-0"
                                >
                                    <div className="mt-3 flex items-center space-x-2 text-sm text-green-700 bg-green-50 px-3 py-2 rounded-md">
                                        <CheckCircleIcon className="h-4 w-4 flex-shrink-0" />
                                        <span>Se ha enviado un nuevo enlace de verificación a su correo.</span>
                                    </div>
                                </Transition>
                            )}
                        </div>
                    )}

                    {/* Botones de acción */}
                    <div className="border-t border-slate-100 pt-5">
                        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                            <PrimaryButton 
                                disabled={processing}
                                className="relative min-h-12 w-full justify-center overflow-hidden rounded-xl bg-red-600 px-6 py-3 font-semibold transition-colors hover:bg-red-700 focus:ring-red-300 sm:w-auto"
                            >
                                {processing && (
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    </div>
                                )}
                                <span className={processing ? 'opacity-0' : 'opacity-100'}>
                                    Guardar cambios
                                </span>
                            </PrimaryButton>

                            <Transition
                                show={recentlySuccessful}
                                enter="transition-all ease-out duration-300"
                                enterFrom="opacity-0 transform scale-95"
                                enterTo="opacity-100 transform scale-100"
                                leave="transition-all ease-in duration-200"
                                leaveTo="opacity-0 transform scale-95"
                            >
                                <div className="flex items-center space-x-2 text-sm font-medium text-green-600">
                                    <CheckCircleIcon className="h-4 w-4" />
                                    <span>¡Guardado correctamente!</span>
                                </div>
                            </Transition>
                        </div>
                    </div>
                </form>
            </div>
        </section>
    );
}
