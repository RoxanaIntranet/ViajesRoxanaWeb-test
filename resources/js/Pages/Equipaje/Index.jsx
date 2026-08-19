import React, { useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, useForm, router } from '@inertiajs/react';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import DangerButton from '@/Components/DangerButton';
import Modal from '@/Components/Modal';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import SelectInput from '@/Components/SelectInput';
import { showConfirm, showDelete, showSuccess, showError } from '@/utils/swal';

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2200;
const IMAGE_QUALITY_STEPS = [0.82, 0.75, 0.68, 0.6, 0.52, 0.45, 0.38, 0.3];

const loadImageFromFile = (file) =>
    new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(image);
        };

        image.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('No se pudo leer la imagen seleccionada.'));
        };

        image.src = objectUrl;
    });

const canvasToBlob = (canvas, type, quality) =>
    new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) {
                resolve(blob);
                return;
            }

            reject(new Error('No se pudo optimizar la imagen.'));
        }, type, quality);
    });

const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => resolve(event.target.result);
        reader.onerror = () => reject(new Error('No se pudo generar la vista previa.'));
        reader.readAsDataURL(file);
    });

const compressImageToMaxSize = async (file) => {
    if (!(file instanceof File)) {
        return file;
    }

    if (file.size <= MAX_IMAGE_SIZE_BYTES) {
        return file;
    }

    const image = await loadImageFromFile(file);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('Tu navegador no pudo optimizar la imagen.');
    }

    let currentWidth = image.naturalWidth || image.width;
    let currentHeight = image.naturalHeight || image.height;

    if (currentWidth > MAX_IMAGE_DIMENSION || currentHeight > MAX_IMAGE_DIMENSION) {
        const scale = Math.min(MAX_IMAGE_DIMENSION / currentWidth, MAX_IMAGE_DIMENSION / currentHeight);
        currentWidth = Math.max(1, Math.round(currentWidth * scale));
        currentHeight = Math.max(1, Math.round(currentHeight * scale));
    }

    let lastBlob = null;
    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'equipaje';

    while (true) {
        canvas.width = currentWidth;
        canvas.height = currentHeight;

        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, currentWidth, currentHeight);
        context.drawImage(image, 0, 0, currentWidth, currentHeight);

        for (const quality of IMAGE_QUALITY_STEPS) {
            const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
            lastBlob = blob;

            if (blob.size <= MAX_IMAGE_SIZE_BYTES) {
                return new File([blob], `${baseName}.jpg`, {
                    type: 'image/jpeg',
                    lastModified: Date.now(),
                });
            }
        }

        const nextWidth = Math.max(1, Math.round(currentWidth * 0.85));
        const nextHeight = Math.max(1, Math.round(currentHeight * 0.85));

        if ((currentWidth <= 400 && currentHeight <= 400) || (nextWidth === currentWidth && nextHeight === currentHeight)) {
            break;
        }

        currentWidth = nextWidth;
        currentHeight = nextHeight;
    }

    if (lastBlob && lastBlob.size <= MAX_IMAGE_SIZE_BYTES) {
        return new File([lastBlob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
        });
    }

    throw new Error('No se pudo reducir la imagen hasta 2MB. Prueba con una foto más liviana.');
};

export default function Index({ auth, hijos, selectedHijo, hijoParam, isTc = false, subgrupoParam = null }) {
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedEquipaje, setSelectedEquipaje] = useState(null);
    const [deletingEquipaje, setDeletingEquipaje] = useState(null);
    const [imagePreviews, setImagePreviews] = useState({
        images: null,
        images1: null,
        images2: null
    });
    const [compressingImages, setCompressingImages] = useState({
        images: false,
        images1: false,
        images2: false
    });

    const { data, setData, post, put, delete: destroy, processing, errors, reset } = useForm({
        hijo_id: '',
        tip_maleta: 'Maleta de 8 kg',
        color: '',
        caracteristicas: '',
        marca: '',
        images: null,
        images1: null,
        images2: null,
        lugar_regis: ''
    });

    const queryParams = {
        ...(hijoParam ? { hijo: hijoParam } : {}),
        ...(subgrupoParam ? { subgrupo: subgrupoParam } : {}),
    };
    const volverHref = isTc
        ? (subgrupoParam
            ? route('dashboard-tc.subgrupo.show', subgrupoParam)
            : route('dashboard-tc'))
        : '/';

    const resetForm = () => {
        reset();
        setImagePreviews({
            images: null,
            images1: null,
            images2: null
        });
        setCompressingImages({
            images: false,
            images1: false,
            images2: false
        });
    };

    const tiposMaleta = [
        { value: 'Maleta de 8 kg', label: 'Equipaje de Mano / Cabina (Hasta 8 kg)' },
        { value: 'Maleta de 23 kg', label: 'Equipaje de Bodega / Maletero (Hasta 23 kg)' }
    ];

    const lugaresRegistro = [
        { value: 'aeropuerto', label: 'Aeropuerto' },
        { value: 'casa', label: 'Casa' },
        { value: 'colegio', label: 'Colegio' }
    ];

    const openEditModal = (equipaje) => {
        setSelectedEquipaje(equipaje);
        setData({
            tip_maleta: equipaje.tip_maleta || 'Maleta de 8 kg',
            color: equipaje.color || '',
            caracteristicas: equipaje.caracteristicas || '',
            marca: equipaje.marca || '',
            images: equipaje.images || '',
            images1: equipaje.images1 || '',
            images2: equipaje.images2 || '',
            lugar_regis: equipaje.lugar_regis || ''
        });
        setShowEditModal(true);
    };

    const closeModals = () => {
        setShowEditModal(false);
        setSelectedEquipaje(null);
        setImagePreviews({
            images: null,
            images1: null,
            images2: null
        });
    };

    const isCompressingAnyImage = Object.values(compressingImages).some(Boolean);

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Confirmar creación con SweetAlert
        const result = await showConfirm(
            '¿Confirmar registro?',
            '¿Estás seguro de que deseas registrar este equipaje?',
            'Sí, registrar',
            'Cancelar'
        );

        if (!result.isConfirmed) {
            return;
        }

        if (isCompressingAnyImage) {
            showError('Imagen en proceso', 'Espera a que termine la optimización de las imágenes antes de registrar.');
            return;
        }

        console.log('=== EQUIPAJE FORM SUBMISSION DEBUG ===');
        console.log('Form data object:', data);
        console.log('Selected hijo:', selectedHijo);
        console.log('Hijo param:', hijoParam);

        const formData = new FormData();
        formData.append('tip_maleta', data.tip_maleta);
        formData.append('color', data.color || '');
        formData.append('caracteristicas', data.caracteristicas || '');
        formData.append('marca', data.marca || '');
        formData.append('lugar_regis', data.lugar_regis || '');

        // Enviar el id del hijo al backend
        if (selectedHijo) {
            formData.append('hijo', selectedHijo.id);
            console.log('Adding hijo from selectedHijo:', selectedHijo.id);
        } else if (hijoParam) {
            formData.append('hijo', hijoParam);
            console.log('Adding hijo from hijoParam:', hijoParam);
        } else if (data.hijo_id) {
            formData.append('hijo_id', data.hijo_id);
            console.log('Adding hijo_id:', data.hijo_id);
        }

        // Agregar archivos si existen
        if (data.images instanceof File) {
            formData.append('images', data.images);
            console.log('Adding images file:', data.images.name);
        }
        if (data.images1 instanceof File) {
            formData.append('images1', data.images1);
            console.log('Adding images1 file:', data.images1.name);
        }
        if (data.images2 instanceof File) {
            formData.append('images2', data.images2);
            console.log('Adding images2 file:', data.images2.name);
        }

        const routeUrl = route('equipaje.store', queryParams);

        console.log('Route params:', queryParams);
        console.log('Final route URL:', routeUrl);
        console.log('FormData entries:');
        for (let [key, value] of formData.entries()) {
            console.log(`  ${key}:`, value);
        }
        console.log('=== END DEBUG ===');

        post(routeUrl, {
            data: formData,
            forceFormData: true,
            onSuccess: () => {
                console.log('✅ Form submitted successfully');
                showSuccess('¡Equipaje registrado!', 'El equipaje ha sido registrado exitosamente.');
                resetForm();
            },
            onError: (errors) => {
                console.log('❌ Form submission errors:', errors);
                showError('Error al registrar', 'Ocurrió un error al registrar el equipaje. Por favor, inténtalo de nuevo.');
            }
        });
    };

    const handleDelete = async (equipaje) => {
        const result = await showDelete(
            '¿Eliminar equipaje?',
            `¿Estás seguro de que deseas eliminar el equipaje de ${equipaje?.hijo?.nombres}? Esta acción no se puede deshacer.`
        );

        if (result.isConfirmed) {
            setDeletingEquipaje(equipaje.id);
            destroy(route('equipaje.destroy', { equipaje: equipaje.id, ...queryParams }), {
                onSuccess: () => {
                    showSuccess('¡Equipaje eliminado!', 'El equipaje ha sido eliminado exitosamente.');
                    closeModals();
                    setDeletingEquipaje(null);
                },
                onError: () => {
                    showError('Error al eliminar', 'Ocurrió un error al eliminar el equipaje. Por favor, inténtalo de nuevo.');
                    setDeletingEquipaje(null);
                }
            });
        }
    };

    const getTipoMaletaLabel = (tipo) => {
        const t = tiposMaleta.find(tm => tm.value === tipo);
        return t ? t.label : tipo;
    };

    const handleImageChange = async (field, file) => {
        if (!file) {
            setData(field, null);
            setImagePreviews(prev => ({
                ...prev,
                [field]: null
            }));
            setCompressingImages(prev => ({
                ...prev,
                [field]: false
            }));
            return;
        }

        setCompressingImages(prev => ({
            ...prev,
            [field]: true
        }));

        try {
            const optimizedFile = await compressImageToMaxSize(file);
            const previewUrl = await readFileAsDataUrl(optimizedFile);

            setData(field, optimizedFile);
            setImagePreviews(prev => ({
                ...prev,
                [field]: previewUrl
            }));
        } catch (error) {
            setData(field, null);
            setImagePreviews(prev => ({
                ...prev,
                [field]: null
            }));
            showError('Error con la imagen', error.message || 'No se pudo procesar la imagen seleccionada.');
        } finally {
            setCompressingImages(prev => ({
                ...prev,
                [field]: false
            }));
        }
    };

    // Obtener todos los equipajes de los hijos
    const equipajes = hijos.flatMap(hijo =>
        (hijo.equipajes || []).map(equipaje => ({
            ...equipaje,
            hijo: hijo
        }))
    );

    return (
        <AuthenticatedLayout
            user={auth.user}
           header={
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h18M3 12h18M3 17h18" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">
                                {selectedHijo ? `Gestión de Equipaje - ${selectedHijo.nombres}` : 'Gestión de Equipaje'}
                            </h2>
                            <p className="text-gray-600">Organiza y controla el equipaje</p>
                        </div>
                    </div>
                     <div className="flex gap-3">
                         <button
                             onClick={() => {
                                 const params = new URLSearchParams();
                                 if (hijoParam) {
                                     params.append('hijo', hijoParam);
                                 }
                                 if (subgrupoParam) {
                                     params.append('subgrupo', subgrupoParam);
                                 }
                                 window.open(`/equipaje/export-pdf?${params.toString()}`, '_blank');
                             }}
                             className="inline-flex items-center gap-2 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors duration-200"
                         >
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                             </svg>
                             Exportar PDF
                         </button>
                         <a
                             href="https://drive.google.com/file/d/1Pmn-F4dg1XzQ6TFRwomVZTMavj0mFhlJ/view?usp=drive_link"
                             target="_blank"
                             rel="noopener noreferrer"
                             className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-colors duration-200"
                         >
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                             </svg>
                             Descargar Normas de Equipaje
                         </a>
                         <Link
                             href={volverHref}
                             className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors duration-200"
                         >
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                             </svg>
                             Volver
                         </Link>
                     </div>
                </div>
            }
        >
            <Head title="Equipaje" />

            <div className="py-12 space-y-8">
                {/* Navegación cuando se está viendo un hijo específico */}
                {selectedHijo && (
                    <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <span className="text-green-800 font-medium">
                                        Viendo equipaje de: <strong>{selectedHijo.nombres}</strong> ({selectedHijo.doc_numero})
                                    </span>
                                </div>
                                <Link
                                    href={route('equipaje.index', subgrupoParam ? { subgrupo: subgrupoParam } : {})}
                                    className="inline-flex items-center px-3 py-2 border border-green-300 rounded-md text-sm font-medium text-green-700 bg-white hover:bg-green-50 transition-colors duration-200 ml-4"
                                >
                                    {isTc ? 'Ver todos los alumnos' : 'Ver todos los hijos'}
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
                {/* Formulario de Creación - Mostrado al inicio */}
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg">
                        <div className="p-6">
                            <div className="flex items-center mb-6">
                                <div className="flex-shrink-0">
                                    <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                    </svg>
                                </div>
                                <div className="ml-3">
                                    <h3 className="text-lg font-medium text-gray-900">
                                        {selectedHijo ? `Registrar Equipaje para ${selectedHijo.nombres}` : 'REGISTRO DE EQUIPAJE'}
                                    </h3>
                                    <p className="text-sm text-gray-500">
                                        {selectedHijo
                                            ? `Registre su equipaje antes de viajar ${selectedHijo.nombres}. Las fotos y datos ingresados servirán como evidencia ante cualquier incidente durante el traslado.`
                                            : 'Registre su equipaje antes de viajar. Las fotos y datos ingresados servirán como evidencia ante cualquier incidente durante el traslado.'
                                        }
                                    </p>
                                </div>
                            </div>

                             <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-6">
                                 {/* Selector de hijo solo cuando no hay un hijo específico seleccionado */}
                                 {!selectedHijo && (
                                     <div>
                                         <InputLabel htmlFor="hijo_id" value={isTc ? 'Seleccionar alumno' : 'Seleccionar Hijo'} />
                                         <SelectInput
                                             id="hijo_id"
                                             value={data.hijo_id || ''}
                                             onChange={(e) => setData('hijo_id', e.target.value)}
                                             className="mt-1 block w-full"
                                             required
                                         >
                                             <option value="">{isTc ? 'Seleccionar alumno' : 'Seleccionar hijo'}</option>
                                             {hijos.map((hijo) => (
                                                 <option key={hijo.id} value={hijo.id}>
                                                     {hijo.nombres} - {hijo.doc_numero}
                                                 </option>
                                             ))}
                                         </SelectInput>
                                         <InputError message={errors.hijo_id} className="mt-2" />
                                     </div>
                                 )}

                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                     <div>
                                         <InputLabel htmlFor="tip_maleta" value="Tipo de Maleta" />
                                         <SelectInput
                                             id="tip_maleta"
                                             value={data.tip_maleta}
                                             onChange={(e) => setData('tip_maleta', e.target.value)}
                                             className="mt-1 block w-full"
                                             required
                                         >
                                             {tiposMaleta.map((tipo) => (
                                                 <option key={tipo.value} value={tipo.value}>
                                                     {tipo.label}
                                                 </option>
                                             ))}
                                         </SelectInput>
                                         <InputError message={errors.tip_maleta} className="mt-2" />
                                     </div>

                                     <div>
                                         <InputLabel htmlFor="color" value="Color" />
                                         <TextInput
                                             id="color"
                                             value={data.color}
                                             onChange={(e) => setData('color', e.target.value)}
                                             className="mt-1 block w-full"
                                             maxLength="50"
                                             placeholder="Ej: Rojo"
                                         />
                                         <InputError message={errors.color} className="mt-2" />
                                     </div>
                                 </div>

                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                     <div>
                                        <InputLabel htmlFor="marca" value="Marca" />
                                         <TextInput
                                            id="marca"
                                            value={data.marca}
                                            onChange={(e) => setData('marca', e.target.value)}
                                             className="mt-1 block w-full"
                                            maxLength="100"
                                            placeholder="Ej. Samsonite, American"
                                         />
                                        <InputError message={errors.marca} className="mt-2" />
                                     </div>

                                     <div>
                                         <InputLabel htmlFor="lugar_regis" value="¿Desde dónde estás registrando el equipaje?" />
                                         <SelectInput
                                             id="lugar_regis"
                                             value={data.lugar_regis}
                                             onChange={(e) => setData('lugar_regis', e.target.value)}
                                             className="mt-1 block w-full"
                                         >
                                             <option value="">Seleccionar lugar</option>
                                             {lugaresRegistro.map((lugar) => (
                                                 <option key={lugar.value} value={lugar.value}>
                                                     {lugar.label}
                                                 </option>
                                             ))}
                                         </SelectInput>
                                         <InputError message={errors.lugar_regis} className="mt-2" />
                                     </div>
                                 </div>

                                <div>
                                    <InputLabel htmlFor="caracteristicas" value="Características" />
                                    <textarea
                                        id="caracteristicas"
                                        value={data.caracteristicas}
                                        onChange={(e) => setData('caracteristicas', e.target.value)}
                                        className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                                        rows="3"
                                        placeholder="Describa las características especiales del equipaje..."
                                    />
                                    <InputError message={errors.caracteristicas} className="mt-2" />
                                </div>

                                 <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                     <div>
                                         <InputLabel htmlFor="images" value="Vista frontal completa" />
                                         <input
                                             id="images"
                                             type="file"
                                             accept="image/*"
                                             capture="environment"
                                             onChange={(e) => handleImageChange('images', e.target.files[0])}
                                              className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                                         />
                                         <p className="mt-1 text-xs text-gray-500">Formatos: JPG, PNG, GIF, WEBP. </p>
                                         {compressingImages.images && (
                                             <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                                         )}
                                         {imagePreviews.images && (
                                             <div className="mt-2">
                                                 <img
                                                     src={imagePreviews.images}
                                                     alt="Vista previa 1"
                                                     className="w-20 h-20 object-cover rounded-md border border-gray-300"
                                                 />
                                             </div>
                                         )}
                                         <InputError message={errors.images} className="mt-2" />
                                     </div>

                                     <div>
                                         <InputLabel htmlFor="images1" value="Vista Lateral completa" />
                                         <input
                                             id="images1"
                                             type="file"
                                             accept="image/*"
                                             capture="environment"
                                             onChange={(e) => handleImageChange('images1', e.target.files[0])}
                                             className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                                         />
                                         <p className="mt-1 text-xs text-gray-500">Formatos: JPG, PNG, GIF, WEBP. </p>
                                         {compressingImages.images1 && (
                                             <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                                         )}
                                         {imagePreviews.images1 && (
                                             <div className="mt-2">
                                                 <img
                                                     src={imagePreviews.images1}
                                                     alt="Vista previa 2"
                                                     className="w-20 h-20 object-cover rounded-md border border-gray-300"
                                                 />
                                             </div>
                                         )}
                                         <InputError message={errors.images1} className="mt-2" />
                                     </div>

                                     <div>
                                         <InputLabel htmlFor="images2" value="Vista de cierres / candado" />
                                         <input
                                             id="images2"
                                             type="file"
                                             accept="image/*"
                                             capture="environment"
                                             onChange={(e) => handleImageChange('images2', e.target.files[0])}
                                            className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                                         />
                                         <p className="mt-1 text-xs text-gray-500">Formatos: JPG, PNG, GIF, WEBP. </p>
                                         {compressingImages.images2 && (
                                             <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                                         )}
                                         {imagePreviews.images2 && (
                                             <div className="mt-2">
                                                 <img
                                                     src={imagePreviews.images2}
                                                     alt="Vista previa 3"
                                                     className="w-20 h-20 object-cover rounded-md border border-gray-300"
                                                 />
                                             </div>
                                         )}
                                         <InputError message={errors.images2} className="mt-2" />
                                     </div>
                                 </div>

                                 <div className="flex justify-end">
                                     <PrimaryButton disabled={processing || isCompressingAnyImage} type="submit">
                                         {processing ? (
                                             <>
                                                 <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
                                                     <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                     <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                 </svg>
                                                 Registrando...
                                             </>
                                         ) : isCompressingAnyImage ? (
                                             'Optimizando imágenes...'
                                         ) : (
                                             <>
                                                 <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                                 </svg>
                                                 Registrar Equipaje
                                             </>
                                         )}
                                     </PrimaryButton>
                                 </div>
                            </form>
                        </div>
                    </div>
                </div>

                {/* Lista de Equipajes - Mostrada al final */}
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg">
                        <div className="p-6">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-lg font-medium text-gray-900">Equipaje Registrado</h3>
                                        <p className="text-sm text-gray-500">
                                            {equipajes.length} {equipajes.length === 1 ? 'item registrado' : 'items registrados'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {(equipajes || []).length === 0 ? (
                                <div className="text-center py-12">
                                    <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                    </svg>
                                    <h3 className="mt-2 text-sm font-medium text-gray-900">No hay equipaje registrado</h3>
                                    <p className="mt-1 text-sm text-gray-500">
                                        Comience registrando su primer equipaje usando el formulario de arriba.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {equipajes.map((equipaje) => (
                                        <div key={equipaje.id} className="border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-all duration-200 bg-gradient-to-br from-white to-gray-50">
                                            <div className="flex justify-between items-start mb-4">
                                                <div>
                                                    <h4 className="font-semibold text-lg text-gray-900">Equipaje</h4>
                                                     <p className="text-sm text-gray-500">Registrado para {equipaje.hijo?.nombres}</p>
                                                </div>
                                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                                    equipaje.tip_maleta === 'Maleta de 23 kg'
                                                        ? 'bg-purple-100 text-purple-800'
                                                        : 'bg-blue-100 text-blue-800'
                                                }`}>
                                                    {getTipoMaletaLabel(equipaje.tip_maleta)}
                                                </span>
                                            </div>

                                             <div className="space-y-2 text-sm mb-4">
                                                 {equipaje.color && (
                                                    <div className="flex items-center">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v12a4 4 0 004 4h4a2 2 0 002-2V5z" />
                                                        </svg>
                                                        <span className="text-gray-600"><strong>Color:</strong> {equipaje.color}</span>
                                                    </div>
                                                )}
                                                {equipaje.marca && (
                                                    <div className="flex items-center">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                                        </svg>
                                                        <span className="text-gray-600"><strong>Marca:</strong> {equipaje.marca}</span>
                                                    </div>
                                                )}
                                                {equipaje.lugar_regis && (
                                                    <div className="flex items-center">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        </svg>
                                                        <span className="text-gray-600"><strong>Lugar:</strong> {equipaje.lugar_regis}</span>
                                                    </div>
                                                )}
                                                {equipaje.caracteristicas && (
                                                    <div className="flex items-start">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                                                        </svg>
                                                        <div className="text-gray-600">
                                                            <strong>Características:</strong>
                                                            <p className="text-xs mt-1">{equipaje.caracteristicas}</p>
                                                        </div>
                                                    </div>
                                                )}
                                                
                                                {/* Fechas de creación y actualización */}
                                                <div className="border-t border-gray-100 pt-2 mt-3">
                                                    <div className="flex items-center mb-1">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                                        </svg>
                                                        <span className="text-gray-600 text-xs">
                                                            <strong>Creado:</strong> {new Date(equipaje.created_at).toLocaleDateString('es-ES', {
                                                                year: 'numeric',
                                                                month: 'short',
                                                                day: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                    {equipaje.updated_at !== equipaje.created_at && (
                                                        <div className="flex items-center">
                                                            <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                                            </svg>
                                                            <span className="text-gray-600 text-xs">
                                                                <strong>Actualizado:</strong> {new Date(equipaje.updated_at).toLocaleDateString('es-ES', {
                                                                    year: 'numeric',
                                                                    month: 'short',
                                                                    day: 'numeric',
                                                                    hour: '2-digit',
                                                                    minute: '2-digit'
                                                                })}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Mostrar imágenes si existen */}
                                            {(equipaje.images || equipaje.images1 || equipaje.images2) && (
                                                <div className="mb-4">
                                                    <p className="text-sm font-medium text-gray-700 mb-2 flex items-center">
                                                        <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                        </svg>
                                                        Imágenes
                                                    </p>
                                                    <div className="flex space-x-2 overflow-x-auto">
                                                        {equipaje.images && (
                                                            <img src={`/${equipaje.images}`} alt="Vista frontal completa" className="w-16 h-16 object-cover rounded-md border border-gray-200 flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => window.open(`/${equipaje.images}`, '_blank')} />
                                                        )}
                                                        {equipaje.images1 && (
                                                            <img src={`/${equipaje.images1}`} alt="Vista Lateral completa" className="w-16 h-16 object-cover rounded-md border border-gray-200 flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => window.open(`/${equipaje.images1}`, '_blank')} />
                                                        )}
                                                        {equipaje.images2 && (
                                                            <img src={`/${equipaje.images2}`} alt="Vista de cierres / candado" className="w-16 h-16 object-cover rounded-md border border-gray-200 flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => window.open(`/${equipaje.images2}`, '_blank')} />
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                             <div className="flex space-x-3 pt-4 border-t border-gray-200">
                                                 <SecondaryButton
                                                     onClick={() => openEditModal(equipaje)}
                                                     className="flex-1 text-sm py-2"
                                                 >
                                                     <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                     </svg>
                                                     Editar
                                                 </SecondaryButton>
                                                  <DangerButton
                                                      onClick={() => handleDelete(equipaje)}
                                                      disabled={deletingEquipaje === equipaje.id}
                                                      className="flex-1 text-sm py-2"
                                                  >
                                                     {deletingEquipaje === equipaje.id ? (
                                                         <>
                                                             <svg className="animate-spin w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24">
                                                                 <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                 <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                             </svg>
                                                             Eliminando...
                                                         </>
                                                     ) : (
                                                         <>
                                                             <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                             </svg>
                                                             Eliminar
                                                         </>
                                                     )}
                                                 </DangerButton>
                                             </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal para Editar */}
            <Modal show={showEditModal} onClose={closeModals}>
                <form onSubmit={async (e) => {
                    e.preventDefault();

                    // Confirmar actualización con SweetAlert
                    const result = await showConfirm(
                        '¿Confirmar actualización?',
                        '¿Estás seguro de que deseas actualizar este equipaje?',
                        'Sí, actualizar',
                        'Cancelar'
                    );

                    if (!result.isConfirmed) {
                        return;
                    }

                    if (isCompressingAnyImage) {
                        showError('Imagen en proceso', 'Espera a que termine la optimización de las imágenes antes de actualizar.');
                        return;
                    }

                     const formData = new FormData();
                     formData.append('_method', 'PUT');
                     formData.append('tip_maleta', data.tip_maleta);
                     formData.append('color', data.color || '');
                     formData.append('caracteristicas', data.caracteristicas || '');
                     formData.append('marca', data.marca || '');
                     formData.append('lugar_regis', data.lugar_regis || '');

                    // Agregar archivos si existen
                    if (data.images instanceof File) formData.append('images', data.images);
                    if (data.images1 instanceof File) formData.append('images1', data.images1);
                    if (data.images2 instanceof File) formData.append('images2', data.images2);

                    router.post(route('equipaje.update', { equipaje: selectedEquipaje.id, ...queryParams }), formData, {
                        onSuccess: () => {
                            showSuccess('¡Equipaje actualizado!', 'El equipaje ha sido actualizado exitosamente.');
                            closeModals();
                        },
                        onError: () => {
                            showError('Error al actualizar', 'Ocurrió un error al actualizar el equipaje. Por favor, inténtalo de nuevo.');
                        }
                    });
                }} encType="multipart/form-data" className="p-6">
                    <h2 className="text-lg font-medium text-gray-900 mb-4">
                        Editar Equipaje #{selectedEquipaje?.id}
                    </h2>

                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                         <div>
                             <InputLabel htmlFor="tip_maleta" value="Tipo de Maleta" />
                             <SelectInput
                                 id="tip_maleta"
                                 value={data.tip_maleta}
                                 onChange={(e) => setData('tip_maleta', e.target.value)}
                                 className="mt-1 block w-full"
                                 required
                             >
                                 {tiposMaleta.map((tipo) => (
                                     <option key={tipo.value} value={tipo.value}>
                                         {tipo.label}
                                     </option>
                                 ))}
                             </SelectInput>
                             <InputError message={errors.tip_maleta} className="mt-2" />
                         </div>

                         <div>
                             <InputLabel htmlFor="color" value="Color" />
                             <TextInput
                                 id="color"
                                 value={data.color}
                                 onChange={(e) => setData('color', e.target.value)}
                                 className="mt-1 block w-full"
                                 maxLength="50"
                             />
                             <InputError message={errors.color} className="mt-2" />
                         </div>
                     </div>

                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                         <div>
                            <InputLabel htmlFor="marca" value="Marca" />
                             <TextInput
                                id="marca"
                                value={data.marca}
                                onChange={(e) => setData('marca', e.target.value)}
                                 className="mt-1 block w-full"
                                maxLength="100"
                                placeholder="Ej. Samsonite, American"
                             />
                            <InputError message={errors.marca} className="mt-2" />
                         </div>

                         <div>
                             <InputLabel htmlFor="lugar_regis" value="¿Desde dónde estás registrando el equipaje?" />
                             <SelectInput
                                 id="lugar_regis"
                                 value={data.lugar_regis}
                                 onChange={(e) => setData('lugar_regis', e.target.value)}
                                 className="mt-1 block w-full"
                             >
                                 <option value="">Seleccionar lugar</option>
                                 {lugaresRegistro.map((lugar) => (
                                     <option key={lugar.value} value={lugar.value}>
                                         {lugar.label}
                                     </option>
                                 ))}
                             </SelectInput>
                             <InputError message={errors.lugar_regis} className="mt-2" />
                         </div>
                     </div>

                    <div className="mt-4">
                        <InputLabel htmlFor="caracteristicas" value="Características" />
                        <textarea
                            id="caracteristicas"
                            value={data.caracteristicas}
                            onChange={(e) => setData('caracteristicas', e.target.value)}
                            className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            rows="3"
                        />
                        <InputError message={errors.caracteristicas} className="mt-2" />
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <InputLabel htmlFor="images" value="Vista frontal completa" />
                            {selectedEquipaje?.images && (
                                <div className="mb-2">
                                    <p className="text-sm text-gray-600 mb-1">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images}`} alt="Imagen actual 1" className="w-16 h-16 object-cover rounded border" />
                                </div>
                            )}
                             <input
                                 id="images"
                                 type="file"
                                 accept="image/*"
                                 capture="environment"
                                 onChange={(e) => handleImageChange('images', e.target.files[0] || null)}
                                 className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                             />
                             <p className="mt-1 text-xs text-gray-500">Deja vacío para mantener la imagen actual. Si subes una nueva, se optimiza y se guarda hasta 2MB.</p>
                             {compressingImages.images && (
                                 <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                             )}
                             {imagePreviews.images && (
                                 <div className="mt-2">
                                     <p className="text-sm text-gray-600 mb-1">Nueva imagen:</p>
                                     <img
                                         src={imagePreviews.images}
                                         alt="Vista previa nueva 1"
                                         className="w-16 h-16 object-cover rounded border"
                                     />
                                 </div>
                             )}
                             <InputError message={errors.images} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="images1" value="Vista Lateral completa" />
                            {selectedEquipaje?.images1 && (
                                <div className="mb-2">
                                    <p className="text-sm text-gray-600 mb-1">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images1}`} alt="Imagen actual 2" className="w-16 h-16 object-cover rounded border" />
                                </div>
                            )}
                             <input
                                 id="images1"
                                 type="file"
                                 accept="image/*"
                                 capture="environment"
                                 onChange={(e) => handleImageChange('images1', e.target.files[0] || null)}
                                 className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                             />
                             <p className="mt-1 text-xs text-gray-500">Deja vacío para mantener la imagen actual. Si subes una nueva, se optimiza y se guarda hasta 2MB.</p>
                             {compressingImages.images1 && (
                                 <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                             )}
                             {imagePreviews.images1 && (
                                 <div className="mt-2">
                                     <p className="text-sm text-gray-600 mb-1">Nueva imagen:</p>
                                     <img
                                         src={imagePreviews.images1}
                                         alt="Vista previa nueva 2"
                                         className="w-16 h-16 object-cover rounded border"
                                     />
                                 </div>
                             )}
                             <InputError message={errors.images1} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="images2" value="Vista de cierres / candado" />
                            {selectedEquipaje?.images2 && (
                                <div className="mb-2">
                                    <p className="text-sm text-gray-600 mb-1">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images2}`} alt="Imagen actual 3" className="w-16 h-16 object-cover rounded border" />
                                </div>
                            )}
                             <input
                                 id="images2"
                                 type="file"
                                 accept="image/*"
                                 capture="environment"
                                 onChange={(e) => handleImageChange('images2', e.target.files[0] || null)}
                                 className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                             />
                             <p className="mt-1 text-xs text-gray-500">Deja vacío para mantener la imagen actual. Si subes una nueva, se optimiza y se guarda hasta 2MB.</p>
                             {compressingImages.images2 && (
                                 <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                             )}
                             {imagePreviews.images2 && (
                                 <div className="mt-2">
                                     <p className="text-sm text-gray-600 mb-1">Nueva imagen:</p>
                                     <img
                                         src={imagePreviews.images2}
                                         alt="Vista previa nueva 3"
                                         className="w-16 h-16 object-cover rounded border"
                                     />
                                 </div>
                             )}
                             <InputError message={errors.images2} className="mt-2" />
                        </div>
                    </div>

                     <div className="mt-6 flex justify-end space-x-3">
                         <SecondaryButton onClick={closeModals} disabled={processing || isCompressingAnyImage}>
                             Cancelar
                         </SecondaryButton>
                         <PrimaryButton disabled={processing || isCompressingAnyImage}>
                             {processing ? (
                                 <>
                                     <svg className="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
                                         <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                         <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                     </svg>
                                     Actualizando...
                                 </>
                             ) : isCompressingAnyImage ? (
                                 'Optimizando imágenes...'
                             ) : (
                                 'Actualizar Equipaje'
                             )}
                         </PrimaryButton>
                     </div>
                </form>
            </Modal>


        </AuthenticatedLayout>
    );
}