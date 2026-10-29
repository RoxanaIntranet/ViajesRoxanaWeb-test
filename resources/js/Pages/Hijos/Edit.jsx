import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import Card from '@/Components/Card';
import { showSuccess, showError } from '../../utils/swal';

export default function Edit({ hijo, users }) {
  // Formatear la fecha para el input date (YYYY-MM-DD)
  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    // Si la fecha ya está en formato YYYY-MM-DD, devolverla tal como está
    if (dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
      return dateString;
    }
    // Si está en otro formato, convertirla
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return date.toISOString().split('T')[0];
  };

  const { data, setData, put, processing, errors } = useForm({
    user_id: hijo.user_id || '',
    nombres: hijo.nombres || '',
    doc_tipo: hijo.doc_tipo || 'DNI',
    doc_numero: hijo.doc_numero || '',
    fecha_nacimiento: formatDateForInput(hijo.fecha_nacimiento),
    genero: hijo.genero || '',
    pais_origen: hijo.pais_origen || '',
    celular: hijo.celular || '',
    grado: hijo.grado || '',
    seccion: hijo.seccion || '',
    pasaporte: hijo.pasaporte || '',
   });

  const submit = (e) => {
    e.preventDefault();
    
    put(route('hijos.update', hijo.id), {
      onSuccess: () => {
        showSuccess('¡Éxito!', 'Hijo actualizado exitosamente.');
      },
      onError: (errors) => {
        showError('Error', 'Por favor revisa los datos ingresados.');
      }
    });
  };

  return (
    <AuthenticatedLayout>
      <Head title={`Editar ${hijo.nombres}`} />

      <div className="px-3 sm:px-4 md:px-6 py-5 sm:py-6">
        <div className="w-full max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-red-600">
              Editar {hijo.nombres}
            </h2>
            <button
              type="button"
              onClick={() => window.history.back()}
              className="w-full sm:w-auto"
            >
              <SecondaryButton className="w-full sm:w-auto gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Volver
              </SecondaryButton>
            </button>
          </div>

          <Card>
            <div className="px-6 py-5">
              <form onSubmit={submit} className="space-y-6">
                {/* Información Personal */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-[#b9272d]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Información Personal
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <InputLabel htmlFor="user_id" value="Padre/Tutor *" />
                      <select
                        id="user_id"
                        value={data.user_id}
                        onChange={(e) => setData('user_id', e.target.value)}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                        required
                      >
                        <option value="">Seleccionar padre/tutor</option>
                        {users?.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name} - {user.email}
                          </option>
                        ))}
                      </select>
                      <InputError message={errors.user_id} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="nombres" value="Nombre completo *" />
                      <TextInput
                        id="nombres"
                        type="text"
                        name="nombres"
                        value={data.nombres}
                        className="mt-1 block w-full"
                        onChange={(e) => setData('nombres', e.target.value)}
                        required
                      />
                      <InputError message={errors.nombres} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="doc_tipo" value="Tipo de documento *" />
                      <select
                        id="doc_tipo"
                        value={data.doc_tipo}
                        onChange={(e) => setData('doc_tipo', e.target.value)}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                        required
                      >
                        <option value="DNI">DNI</option>
                        <option value="carnet_extranjeria">Carné de Extranjería</option>
                        <option value="pasaporte">Pasaporte</option>
                      </select>
                      <InputError message={errors.doc_tipo} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="doc_numero" value="Número de documento *" />
                      <TextInput
                        id="doc_numero"
                        type="text"
                        name="doc_numero"
                        value={data.doc_numero}
                        className="mt-1 block w-full"
                        onChange={(e) => setData('doc_numero', e.target.value)}
                        required
                      />
                      <InputError message={errors.doc_numero} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="fecha_nacimiento" value="Fecha de nacimiento" />
                      <TextInput
                        id="fecha_nacimiento"
                        type="date"
                        name="fecha_nacimiento"
                        value={data.fecha_nacimiento}
                        className="mt-1 block w-full"
                        onChange={(e) => setData('fecha_nacimiento', e.target.value)}
                      />
                      <InputError message={errors.fecha_nacimiento} className="mt-2" />
                    </div>
                  </div>
                </div>

                {/* Estos datos alimentan mensajería, fichas y organización escolar. */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Información operativa
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <InputLabel htmlFor="genero" value="Género" />
                      <select
                        id="genero"
                        value={data.genero}
                        onChange={(e) => setData('genero', e.target.value)}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-red-500 focus:ring-red-500"
                      >
                        <option value="">Sin especificar</option>
                        <option value="masculino">Masculino</option>
                        <option value="femenino">Femenino</option>
                        <option value="otro">Otro</option>
                      </select>
                      <InputError message={errors.genero} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="pais_origen" value="País de origen" />
                      <TextInput
                        id="pais_origen"
                        value={data.pais_origen}
                        onChange={(e) => setData('pais_origen', e.target.value)}
                        className="mt-1 block w-full"
                      />
                      <InputError message={errors.pais_origen} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="celular" value="Celular del alumno" />
                      <TextInput
                        id="celular"
                        type="tel"
                        value={data.celular}
                        onChange={(e) => setData('celular', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="+51 912345678"
                      />
                      <InputError message={errors.celular} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="pasaporte" value="Pasaporte" />
                      <TextInput
                        id="pasaporte"
                        value={data.pasaporte}
                        onChange={(e) => setData('pasaporte', e.target.value)}
                        className="mt-1 block w-full"
                      />
                      <InputError message={errors.pasaporte} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="grado" value="Grado" />
                      <TextInput
                        id="grado"
                        value={data.grado}
                        onChange={(e) => setData('grado', e.target.value)}
                        className="mt-1 block w-full"
                      />
                      <InputError message={errors.grado} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="seccion" value="Sección" />
                      <TextInput
                        id="seccion"
                        value={data.seccion}
                        onChange={(e) => setData('seccion', e.target.value)}
                        className="mt-1 block w-full"
                      />
                      <InputError message={errors.seccion} className="mt-2" />
                    </div>
                  </div>
                </div>



                {/* Botones */}
                <div className="flex flex-col sm:flex-row gap-3 sm:justify-end pt-6 border-t">
                  <Link href={route('hijos.show', hijo.id)} className="w-full sm:w-auto">
                    <SecondaryButton className="w-full sm:w-auto">
                      Cancelar
                    </SecondaryButton>
                  </Link>
                  <PrimaryButton 
                    type="submit" 
                    disabled={processing}
                    className="w-full sm:w-auto"
                  >
                    {processing ? 'Actualizando...' : 'Actualizar Hijo'}
                  </PrimaryButton>
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}
