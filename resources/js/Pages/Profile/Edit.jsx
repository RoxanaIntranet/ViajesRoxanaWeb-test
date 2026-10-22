import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';

export default function Edit({ mustVerifyEmail, status }) {
    return (
        <AuthenticatedLayout
            header={
                <h2 className="text-xl font-semibold leading-tight text-gray-800">
                     Perfil
                </h2>
            }
        >
            <Head title="Mi perfil" />

            <div className="min-h-screen bg-[#fff1f2] px-4 py-6 sm:px-6 sm:py-10">
                <div className="mx-auto max-w-4xl space-y-5 sm:space-y-6">
                    <div className="flex items-center justify-between gap-5 overflow-hidden rounded-2xl border border-red-100 bg-white px-5 py-5 shadow-sm sm:px-8 sm:py-7">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-600">Mi cuenta</p>
                            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Su información, en un solo lugar</h1>
                            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">Actualice sus datos de contacto y mantenga segura su cuenta.</p>
                        </div>
                        <img src="/imgs/perfilvr.png" alt="" aria-hidden="true" className="hidden h-28 w-28 shrink-0 object-contain sm:block" />
                    </div>

                    <div>
                        <UpdateProfileInformationForm
                            mustVerifyEmail={mustVerifyEmail}
                            status={status}
                            className="w-full"
                        />
                    </div>

                    <section className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-5 py-5 sm:px-8" aria-label="Ayuda sobre su perfil">
                        <h2 className="text-base font-bold text-slate-900">Preguntas frecuentes</h2>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <details className="rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm text-slate-700">
                                <summary className="cursor-pointer font-semibold">¿Para qué se usa mi celular?</summary>
                                <p className="mt-2 leading-5 text-slate-600">Para comunicarnos con usted sobre el viaje y sus avisos importantes.</p>
                            </details>
                            <details className="rounded-xl border border-emerald-100 bg-white px-4 py-3 text-sm text-slate-700">
                                <summary className="cursor-pointer font-semibold">¿Puedo cambiar mis datos después?</summary>
                                <p className="mt-2 leading-5 text-slate-600">Sí. Vuelve a esta página, actualiza la información y guarda los cambios.</p>
                            </details>
                        </div>
                    </section>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                        <UpdatePasswordForm className="mx-auto max-w-2xl" />
                    </div>

                    <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm sm:p-8">
                        <DeleteUserForm className="w-full" />
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
