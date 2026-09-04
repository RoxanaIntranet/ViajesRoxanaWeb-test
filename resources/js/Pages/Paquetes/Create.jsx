import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import { showSuccess, showError } from '../../utils/swal';
import {
  optimizePaqueteImage,
  readFileAsDataUrl,
  PAQUETE_IMAGE_MAX_BYTES,
} from '@/utils/compressImageToMaxSize';

export default function Create() {
  const [imagenPreview, setImagenPreview] = useState(null);
  const [compressingImagen, setCompressingImagen] = useState(false);
  const { data, setData, post, processing, errors, reset } = useForm({
    nombre: '',
    destino: '',
    descripcion: '',
    imagen: null,
    activo: true,
  });

  const handleImagenChange = async (e) => {
    const file = e.target.files[0];
    if (!file) {
      setData('imagen', null);
      setImagenPreview(null);
      return;
    }

    setCompressingImagen(true);

    try {
      const optimizedFile = await optimizePaqueteImage(file);
      const previewUrl = await readFileAsDataUrl(optimizedFile);
      setData('imagen', optimizedFile);
      setImagenPreview(previewUrl);
    } catch (error) {
      setData('imagen', null);
      setImagenPreview(null);
      e.target.value = '';
      showError('Error con la imagen', error.message || 'No se pudo procesar la imagen seleccionada.');
    } finally {
      setCompressingImagen(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (compressingImagen) {
      showError('Imagen en proceso', 'Espera a que termine la optimización de la imagen antes de guardar.');
      return;
    }

    if (data.imagen instanceof File && data.imagen.size > PAQUETE_IMAGE_MAX_BYTES) {
      showError('Imagen muy pesada', 'Vuelve a elegir la imagen e inténtalo de nuevo.');
      return;
    }

    // forceFormData envía el archivo como multipart (Inertia lo convierte automáticamente si hay un File).
    post(route('paquetes.store'), {
      forceFormData: true,
      onSuccess: () => {
        showSuccess('¡Paquete creado!', 'El paquete ha sido creado exitosamente.');
        reset();
        setImagenPreview(null);
      },
      onError: (formErrors) => {
        showError('Error', formErrors.imagen || 'No se pudo crear el paquete. Revisa los datos ingresados.');
      }
    });
  };

  return (
    <AuthenticatedLayout
      header={
        <div className="w-full flex justify-between items-center">
          <div className="flex items-center gap-3" id="crear-paquete">
            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Crear Nuevo Paquete</h2>
          </div>

          <div id="volver-paquetes">
            <Link href={route('paquetes.index')}>
              <SecondaryButton className="border-gray-300 hover:bg-gray-50 text-gray-700">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Volver a Paquetes
              </SecondaryButton>
            </Link>
          </div>
        </div>
      }
    >
      <Head title="Crear Paquete" />

      <div className="py-8">
        <div className="mx-auto max-w-4xl sm:px-6 lg:px-8">
          <div className="overflow-hidden bg-white shadow-lg sm:rounded-xl border border-gray-100">
            <div className="p-8">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-gradient-to-br from-red-50 to-rose-50 p-6 rounded-xl border border-red-100">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                      <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900">Información del Paquete</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <InputLabel htmlFor="nombre" value="Nombre del Paquete" />
                      <TextInput
                        id="nombre"
                        type="text"
                        value={data.nombre}
                        onChange={(e) => setData('nombre', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: Paquete a Cusco"
                        required
                      />
                      <InputError message={errors.nombre} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel htmlFor="destino" value="Destino" />
                      <TextInput
                        id="destino"
                        type="text"
                        value={data.destino}
                        onChange={(e) => setData('destino', e.target.value)}
                        className="mt-1 block w-full"
                        placeholder="Ej: Cusco, Perú"
                        required
                      />
                      <InputError message={errors.destino} className="mt-2" />
                    </div>

                    <div className="md:col-span-2">
                      <InputLabel htmlFor="descripcion" value="Descripción" />
                      <textarea
                        id="descripcion"
                        value={data.descripcion}
                        onChange={(e) => setData('descripcion', e.target.value)}
                        className="mt-1 block w-full border-gray-300 rounded-lg shadow-sm focus:border-red-500 focus:ring-red-500 bg-white"
                        rows="4"
                        placeholder="Descripción detallada del paquete..."
                      ></textarea>
                      <InputError message={errors.descripcion} className="mt-2" />
                    </div>

                    <div className="md:col-span-2">
                      <InputLabel htmlFor="imagen" value="Imagen del paquete" />
                      <input
                        id="imagen"
                        type="file"
                        accept="image/jpeg,image/png,image/jpg,image/webp,image/gif"
                        onChange={handleImagenChange}
                        disabled={compressingImagen}
                        className="mt-1 block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-red-50 file:text-red-700 hover:file:bg-red-100 disabled:opacity-60"
                      />
                      <p className="mt-1 text-xs text-gray-500">JPG, PNG, WEBP o GIF. Se optimiza en el navegador antes de subir. Se muestra en Mis Viajes.</p>
                      {compressingImagen && (
                        <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                      )}
                      {imagenPreview && (
                        <img
                          src={imagenPreview}
                          alt="Vista previa"
                          className="mt-3 h-40 w-full max-w-md object-cover rounded-lg border border-gray-200"
                        />
                      )}
                      <InputError message={errors.imagen} className="mt-2" />
                    </div>

                    <div>
                      <InputLabel value="Estado" />
                      <div className="mt-2">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={data.activo}
                            onChange={(e) => setData('activo', e.target.checked)}
                            className="rounded border-gray-300 text-red-600 shadow-sm focus:border-red-500 focus:ring-red-500"
                          />
                          <span className="ml-2 text-sm text-gray-600">Paquete activo</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-8 border-t border-gray-200">
                  <Link href={route('paquetes.index')}>
                    <SecondaryButton
                      type="button"
                      className="px-6 py-3 text-sm font-medium border-gray-300 hover:border-gray-400 hover:bg-gray-50 transition-colors duration-200"
                    >
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Cancelar
                    </SecondaryButton>
                  </Link>

                  <PrimaryButton
                    type="submit"
                    disabled={processing || compressingImagen}
                    className="px-8 py-3 text-sm font-medium bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 focus:ring-red-500 shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {processing ? (
                      <>
                        <svg
                          className="animate-spin -ml-1 mr-3 h-4 w-4 text-white"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Creando...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Crear Paquete
                      </>
                    )}
                  </PrimaryButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AuthenticatedLayout>
  );
}