import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import LocationModal from '@/Components/LocationModal';
import InteractiveMap from '@/Components/InteractiveMap';
import ErrorBoundary from '@/Components/ErrorBoundary';
import mapboxService from '@/services/mapboxService';
import { showConfirm, showDelete, showSuccess, showError } from '@/utils/swal';
import {
    ArrowLeft,
    Bell,
    Briefcase,
    Camera,
    Clock,
    Download,
    FileText,
    Info,
    MapPin,
    Tag,
    UserRound,
} from 'lucide-react';

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2200;
const IMAGE_QUALITY_STEPS = [0.82, 0.75, 0.68, 0.6, 0.52, 0.45, 0.38, 0.3];
const CARACTERISTICAS_MAX = 120;
const BRAND_GREEN = '#108948';

const COLORES_MALETA = [
    { value: 'Negro', hex: '#111827' },
    { value: 'Azul', hex: '#2563eb' },
    { value: 'Rojo', hex: '#dc2626' },
    { value: 'Verde', hex: '#16a34a' },
    { value: 'Gris', hex: '#6b7280' },
    { value: 'Blanco', hex: '#e5e7eb' },
    { value: 'Amarillo', hex: '#eab308' },
    { value: 'Naranja', hex: '#ea580c' },
    { value: 'Morado', hex: '#7c3aed' },
    { value: 'Rosa', hex: '#db2777' },
    { value: 'Marrón', hex: '#92400e' },
    { value: 'Celeste', hex: '#0ea5e9' },
];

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

function grupoLabel(hijo) {
    const grado = (hijo?.grado || '').toString().trim();
    const seccion = (hijo?.seccion || '').toString().trim();
    return `${grado}${seccion}`.trim();
}

function colorHex(colorName) {
    return COLORES_MALETA.find((color) => color.value === colorName)?.hex || '#9ca3af';
}

function optionLabel(options, value, fallback = '') {
    return options.find((item) => item.value === value)?.label || value || fallback;
}

function locationTitle(descripcion, fallback = 'Ubicación registrada') {
    if (!descripcion) {
        return fallback;
    }

    const withoutUrl = descripcion
        .replace(/(https?:\/\/[^\s<>"']+)/gi, '')
        .replace(/([a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s<>"']*)/gi, '')
        .trim();

    return withoutUrl || fallback;
}

function formatLocationTime(dateString) {
    if (!dateString) {
        return null;
    }

    const date = new Date(dateString);
    const time = date.toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    });
    const isToday = date.toDateString() === new Date().toDateString();

    if (isToday) {
        return `Hoy, ${time}`;
    }

    return `${date.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}, ${time}`;
}

function formatRelativeFromNow(dateString) {
    if (!dateString) {
        return null;
    }

    const minutes = Math.max(0, Math.round((Date.now() - new Date(dateString).getTime()) / 60000));

    if (minutes < 1) {
        return 'Actualizado hace un momento';
    }
    if (minutes === 1) {
        return 'Actualizado hace 1 min';
    }
    if (minutes < 60) {
        return `Actualizado hace ${minutes} min`;
    }

    const hours = Math.round(minutes / 60);
    if (hours < 24) {
        return `Actualizado hace ${hours} h`;
    }

    return `Actualizado el ${new Date(dateString).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}`;
}

function FieldIcon({ icon: Icon, left, children }) {
    return (
        <div className="relative">
            {left ?? (
                <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" strokeWidth={1.75} />
            )}
            {children}
        </div>
    );
}

function PhotoDropZone({ id, label, preview, compressing, error, onFile }) {
    const inputRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleFiles = (files) => {
        const file = files?.[0];
        if (file) {
            onFile(file);
        }
    };

    return (
        <div>
            <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                    handleFiles(event.dataTransfer.files);
                }}
                className={`flex min-h-[148px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-3 py-4 text-center transition ${
                    isDragging
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 bg-gray-50 hover:border-green-400 hover:bg-green-50/60'
                }`}
            >
                {preview ? (
                    <img src={preview} alt={`Vista previa ${label}`} className="h-24 w-full rounded-lg object-cover" />
                ) : (
                    <>
                        <p className="mb-2 text-sm font-semibold text-gray-800">{label}</p>
                        <Camera className="mb-2 h-6 w-6 text-gray-400" strokeWidth={1.75} />
                        <span className="text-xs text-gray-500">
                            {compressing ? 'Optimizando imagen...' : 'Subir foto o arrastrar imagen (jpg/jpeg/png)'}
                        </span>
                    </>
                )}
            </button>
            <input
                ref={inputRef}
                id={id}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(event) => handleFiles(event.target.files)}
            />
            <InputError message={error} className="mt-2" />
        </div>
    );
}

export default function Index({ auth, hijos, selectedHijo, hijoParam, isTc = false, subgrupoParam = null }) {
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedEquipaje, setSelectedEquipaje] = useState(null);
    const [deletingEquipaje, setDeletingEquipaje] = useState(null);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [imagePreviews, setImagePreviews] = useState({
        images: null,
        images1: null,
        images2: null,
    });
    const [compressingImages, setCompressingImages] = useState({
        images: false,
        images1: false,
        images2: false,
    });
    const [currentAddress, setCurrentAddress] = useState('Obteniendo ubicación...');
    const [lastUpdate, setLastUpdate] = useState(null);
    const [lastLocation, setLastLocation] = useState(null);
    const [locationLoading, setLocationLoading] = useState(false);
    const [locationError, setLocationError] = useState(null);

    const { data, setData, post, delete: destroy, processing, errors, reset } = useForm({
        hijo_id: '',
        tip_maleta: 'Maleta de 8 kg',
        num_etiqueta: '',
        color: '',
        caracteristicas: '',
        marca: '',
        images: null,
        images1: null,
        images2: null,
        lugar_regis: '',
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

    const tiposMaleta = [
        { value: 'Maleta de 8 kg', label: 'Equipaje de Mano / Cabina (Hasta 8 kg)' },
        { value: 'Maleta de 23 kg', label: 'Equipaje de Bodega / Maletero (Hasta 23 kg)' },
    ];

    const lugaresRegistro = [
        { value: 'aeropuerto', label: 'Aeropuerto' },
        { value: 'casa', label: 'Casa' },
        { value: 'colegio', label: 'Colegio' },
    ];

    const resetForm = () => {
        reset();
        setImagePreviews({
            images: null,
            images1: null,
            images2: null,
        });
        setCompressingImages({
            images: false,
            images1: false,
            images2: false,
        });
    };

    const openEditModal = (equipaje) => {
        setSelectedEquipaje(equipaje);
        setData({
            hijo_id: data.hijo_id,
            tip_maleta: equipaje.tip_maleta || 'Maleta de 8 kg',
            num_etiqueta: equipaje.num_etiqueta || '',
            color: equipaje.color || '',
            caracteristicas: equipaje.caracteristicas || '',
            marca: equipaje.marca || '',
            images: equipaje.images || '',
            images1: equipaje.images1 || '',
            images2: equipaje.images2 || '',
            lugar_regis: equipaje.lugar_regis || '',
        });
        setShowEditModal(true);
    };

    const closeModals = () => {
        setShowEditModal(false);
        setSelectedEquipaje(null);
        setImagePreviews({
            images: null,
            images1: null,
            images2: null,
        });
    };

    const isCompressingAnyImage = Object.values(compressingImages).some(Boolean);

    const handleSubmit = async (e) => {
        e.preventDefault();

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

        if (!(data.images instanceof File) || !(data.images1 instanceof File) || !(data.images2 instanceof File)) {
            showError('Fotos incompletas', 'Debes subir las 3 fotos de la maleta (frontal, lateral y cierre / candado).');
            return;
        }

        const formData = new FormData();
        formData.append('tip_maleta', data.tip_maleta);
        formData.append('num_etiqueta', data.num_etiqueta || '');
        formData.append('color', data.color || '');
        formData.append('caracteristicas', data.caracteristicas || '');
        formData.append('marca', data.marca || '');
        formData.append('lugar_regis', data.lugar_regis || '');

        if (selectedHijo) {
            formData.append('hijo', selectedHijo.id);
        } else if (hijoParam) {
            formData.append('hijo', hijoParam);
        } else if (data.hijo_id) {
            formData.append('hijo_id', data.hijo_id);
        }

        if (data.images instanceof File) {
            formData.append('images', data.images);
        }
        if (data.images1 instanceof File) {
            formData.append('images1', data.images1);
        }
        if (data.images2 instanceof File) {
            formData.append('images2', data.images2);
        }

        post(route('equipaje.store', queryParams), {
            data: formData,
            forceFormData: true,
            onSuccess: () => {
                showSuccess('¡Equipaje registrado!', 'El equipaje ha sido registrado exitosamente.');
                resetForm();
            },
            onError: () => {
                showError('Error al registrar', 'Ocurrió un error al registrar el equipaje. Por favor, inténtalo de nuevo.');
            },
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
                },
            });
        }
    };

    const handleImageChange = async (field, file) => {
        if (!file) {
            setData(field, null);
            setImagePreviews((prev) => ({
                ...prev,
                [field]: null,
            }));
            setCompressingImages((prev) => ({
                ...prev,
                [field]: false,
            }));
            return;
        }

        setCompressingImages((prev) => ({
            ...prev,
            [field]: true,
        }));

        try {
            const optimizedFile = await compressImageToMaxSize(file);
            const previewUrl = await readFileAsDataUrl(optimizedFile);

            setData(field, optimizedFile);
            setImagePreviews((prev) => ({
                ...prev,
                [field]: previewUrl,
            }));
        } catch (error) {
            setData(field, null);
            setImagePreviews((prev) => ({
                ...prev,
                [field]: null,
            }));
            showError('Error con la imagen', error.message || 'No se pudo procesar la imagen seleccionada.');
        } finally {
            setCompressingImages((prev) => ({
                ...prev,
                [field]: false,
            }));
        }
    };

    const locationHijo = selectedHijo
        || hijos.find((hijo) => String(hijo.id) === String(data.hijo_id))
        || (hijos.length === 1 ? hijos[0] : null);

    const equipajes = useMemo(
        () => hijos.flatMap((hijo) =>
            (hijo.equipajes || []).map((equipaje) => ({
                ...equipaje,
                hijo,
            }))
        ),
        [hijos]
    );

    const sidebarEquipajes = locationHijo
        ? (locationHijo.equipajes || []).map((equipaje) => ({
            ...equipaje,
            hijo: locationHijo,
        }))
        : equipajes;

    const colorOptions = useMemo(() => {
        if (data.color && !COLORES_MALETA.some((color) => color.value === data.color)) {
            return [...COLORES_MALETA, { value: data.color, hex: '#9ca3af' }];
        }
        return COLORES_MALETA;
    }, [data.color]);

    const studentGroup = grupoLabel(locationHijo);
    const hasCoords = lastLocation?.latitude != null && lastLocation?.longitude != null;
    const mapMarkers = hasCoords
        ? [{
            longitude: lastLocation.longitude,
            latitude: lastLocation.latitude,
            title: locationTitle(lastLocation.descripcion, 'Última ubicación'),
            description: currentAddress,
            color: '#EF4444',
        }]
        : [];

    useEffect(() => {
        window.mapboxToken = window.mapboxToken || 'pk.eyJ1IjoiZnJhbGNoIiwiYSI6ImNtZXJ0ZGk1bzBhcDcyaXBxOGpvY3F5bjcifQ.jBkOkpE1eJoYVs-g5BifWA';
    }, []);

    // Misma fuente que el home: última fila de trazabilidad del alumno.
    useEffect(() => {
        if (!locationHijo?.id) {
            setLastLocation(null);
            setCurrentAddress('Sin datos de ubicación');
            setLastUpdate(null);
            setLocationError(null);
            return;
        }

        const fetchLastLocation = async () => {
            setLocationLoading(true);
            setLocationError(null);

            try {
                const response = await fetch(`/hijo-location/${locationHijo.id}/last`, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    credentials: 'same-origin',
                });

                if (response.status === 404) {
                    setLastLocation(null);
                    setCurrentAddress('Sin datos de ubicación');
                    setLastUpdate(null);
                    setLocationError(null);
                    return;
                }

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const payload = await response.json();
                const location = payload.location;
                const coordsOk = location?.latitude != null && location?.longitude != null;

                if (payload.success && coordsOk) {
                    setLastLocation(location);
                    setLastUpdate(new Date(location.timestamp));

                    try {
                        const addressData = await mapboxService.reverseGeocode(location.longitude, location.latitude);
                        setCurrentAddress(addressData.address);
                    } catch (geoError) {
                        console.error('Error en geocodificación inversa:', geoError);
                        setCurrentAddress('Dirección no disponible');
                    }
                } else {
                    setLastLocation(null);
                    setCurrentAddress('Sin datos de ubicación');
                    setLastUpdate(null);
                    setLocationError(null);
                }
            } catch (error) {
                console.error('Error cargando ubicación del hijo:', error);
                setLocationError(error.message || 'Error al cargar ubicación');
                setCurrentAddress('Error al obtener ubicación');
                setLastLocation(null);
            } finally {
                setLocationLoading(false);
            }
        };

        fetchLastLocation();
    }, [locationHijo?.id]);

    const openPdf = () => {
        const params = new URLSearchParams();
        if (hijoParam) {
            params.append('hijo', hijoParam);
        }
        if (subgrupoParam) {
            params.append('subgrupo', subgrupoParam);
        }
        window.open(`/equipaje/export-pdf?${params.toString()}`, '_blank');
    };

    const inputWithIconClass = 'mt-1 !pl-10';

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#108948] shadow-sm">
                            <Briefcase className="h-6 w-6 text-white" strokeWidth={1.75} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">Registrar maleta</h2>
                            <p className="text-sm text-gray-600">
                                Registra los datos de una maleta que llevará tu hijo en el viaje.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={openPdf}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-500 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                        >
                            <FileText className="h-4 w-4" strokeWidth={1.75} />
                            Descargar PDF
                        </button>
                        <a
                            href="https://drive.google.com/file/d/1Pmn-F4dg1XzQ6TFRwomVZTMavj0mFhlJ/view?usp=drive_link"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg border border-green-600 px-4 py-2 text-sm font-medium text-green-700 transition hover:bg-green-50"
                        >
                            <Download className="h-4 w-4" strokeWidth={1.75} />
                            Descargar Normas de Equipaje
                        </a>
                        <Link
                            href={volverHref}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                        >
                            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                            Volver
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title="Registrar maleta" />

            <div className="py-8">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                        <div className="lg:col-span-2">
                            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                                <div className="p-6">
                                    <div className="mb-5 flex items-start gap-3">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                                            <Briefcase className="h-5 w-5" strokeWidth={1.75} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-semibold text-gray-900">Datos de la maleta</h3>
                                            <p className="text-sm text-gray-500">
                                                Completa la información de la maleta que llevará tu hijo.
                                            </p>
                                        </div>
                                    </div>

                                    {locationHijo && (
                                        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
                                            <span className="inline-flex items-center gap-2">
                                                <UserRound className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                                                Estudiante: <span className="font-semibold">{locationHijo.nombres}</span>
                                            </span>
                                            {studentGroup && (
                                                <span>
                                                    Grupo: <span className="font-semibold">{studentGroup}</span>
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-5">
                                        {!selectedHijo && (
                                            <div>
                                                <InputLabel htmlFor="hijo_id" value={isTc ? 'Seleccionar alumno' : 'Seleccionar Hijo'} />
                                                <FieldIcon icon={UserRound}>
                                                    <SelectInput
                                                        id="hijo_id"
                                                        value={data.hijo_id || ''}
                                                        onChange={(e) => setData('hijo_id', e.target.value)}
                                                        className={inputWithIconClass}
                                                        required
                                                    >
                                                        <option value="">{isTc ? 'Seleccionar alumno' : 'Seleccionar hijo'}</option>
                                                        {hijos.map((hijo) => (
                                                            <option key={hijo.id} value={hijo.id}>
                                                                {hijo.nombres} - {hijo.doc_numero}
                                                            </option>
                                                        ))}
                                                    </SelectInput>
                                                </FieldIcon>
                                                <InputError message={errors.hijo_id} className="mt-2" />
                                            </div>
                                        )}

                                        <div>
                                            <InputLabel htmlFor="tip_maleta" value="Tipo de maleta" />
                                            <FieldIcon icon={Briefcase}>
                                                <SelectInput
                                                    id="tip_maleta"
                                                    value={data.tip_maleta}
                                                    onChange={(e) => setData('tip_maleta', e.target.value)}
                                                    className={inputWithIconClass}
                                                    required
                                                >
                                                    {tiposMaleta.map((tipo) => (
                                                        <option key={tipo.value} value={tipo.value}>
                                                            {tipo.label}
                                                        </option>
                                                    ))}
                                                </SelectInput>
                                            </FieldIcon>
                                            <InputError message={errors.tip_maleta} className="mt-2" />
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                            <div>
                                                <InputLabel htmlFor="color" value="Color" />
                                                <FieldIcon
                                                    left={
                                                        <span
                                                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-gray-200"
                                                            style={{ backgroundColor: data.color ? colorHex(data.color) : '#111827' }}
                                                            aria-hidden="true"
                                                        />
                                                    }
                                                >
                                                    <SelectInput
                                                        id="color"
                                                        value={data.color}
                                                        onChange={(e) => setData('color', e.target.value)}
                                                        className={inputWithIconClass}
                                                    >
                                                        <option value="">Seleccionar color</option>
                                                        {colorOptions.map((color) => (
                                                            <option key={color.value} value={color.value}>
                                                                {color.value}
                                                            </option>
                                                        ))}
                                                    </SelectInput>
                                                </FieldIcon>
                                                <InputError message={errors.color} className="mt-2" />
                                            </div>

                                            <div>
                                                <InputLabel htmlFor="marca" value="Marca" />
                                                <FieldIcon icon={Tag}>
                                                    <TextInput
                                                        id="marca"
                                                        value={data.marca}
                                                        onChange={(e) => setData('marca', e.target.value)}
                                                        className={inputWithIconClass}
                                                        maxLength="100"
                                                        placeholder="Ej. Samsonite"
                                                    />
                                                </FieldIcon>
                                                <InputError message={errors.marca} className="mt-2" />
                                            </div>

                                            <div>
                                                <InputLabel htmlFor="lugar_regis" value="Lugar de registro" />
                                                <FieldIcon icon={MapPin}>
                                                    <SelectInput
                                                        id="lugar_regis"
                                                        value={data.lugar_regis}
                                                        onChange={(e) => setData('lugar_regis', e.target.value)}
                                                        className={inputWithIconClass}
                                                    >
                                                        <option value="">Seleccionar lugar</option>
                                                        {lugaresRegistro.map((lugar) => (
                                                            <option key={lugar.value} value={lugar.value}>
                                                                {lugar.label}
                                                            </option>
                                                        ))}
                                                    </SelectInput>
                                                </FieldIcon>
                                                <InputError message={errors.lugar_regis} className="mt-2" />
                                            </div>
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="num_etiqueta" value="Etiqueta / Identificador (opcional)" />
                                            <FieldIcon icon={Tag}>
                                                <TextInput
                                                    id="num_etiqueta"
                                                    value={data.num_etiqueta}
                                                    onChange={(e) => setData('num_etiqueta', e.target.value)}
                                                    className={inputWithIconClass}
                                                    maxLength="100"
                                                    placeholder="Ej. MF-01, Etiqueta azul, etc."
                                                />
                                            </FieldIcon>
                                            <p className="mt-1 text-xs text-gray-500">Esto ayuda a identificar tu maleta fácilmente.</p>
                                            <InputError message={errors.num_etiqueta} className="mt-2" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="caracteristicas" value="Características distintivas (opcional)" />
                                            <textarea
                                                id="caracteristicas"
                                                value={data.caracteristicas}
                                                onChange={(e) => setData('caracteristicas', e.target.value.slice(0, CARACTERISTICAS_MAX))}
                                                className="mt-1 block w-full rounded-lg border-gray-300 shadow-sm focus:border-green-600 focus:ring-green-600"
                                                rows="3"
                                                maxLength={CARACTERISTICAS_MAX}
                                                placeholder="Ej. Cinta roja en asa, sticker lateral, rayón en la parte frontal..."
                                            />
                                            <div className="mt-1 flex items-center justify-between">
                                                <InputError message={errors.caracteristicas} />
                                                <p className="ml-auto text-xs text-gray-400">
                                                    {(data.caracteristicas || '').length}/{CARACTERISTICAS_MAX}
                                                </p>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="mb-3 text-sm font-medium text-gray-800">Fotos de la maleta (3 obligatorias)</p>
                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                                <PhotoDropZone
                                                    id="images"
                                                    label="1 Frontal"
                                                    preview={imagePreviews.images}
                                                    compressing={compressingImages.images}
                                                    error={errors.images}
                                                    onFile={(file) => handleImageChange('images', file)}
                                                />
                                                <PhotoDropZone
                                                    id="images1"
                                                    label="2 Lateral"
                                                    preview={imagePreviews.images1}
                                                    compressing={compressingImages.images1}
                                                    error={errors.images1}
                                                    onFile={(file) => handleImageChange('images1', file)}
                                                />
                                                <PhotoDropZone
                                                    id="images2"
                                                    label="3 Cierre / candado"
                                                    preview={imagePreviews.images2}
                                                    compressing={compressingImages.images2}
                                                    error={errors.images2}
                                                    onFile={(file) => handleImageChange('images2', file)}
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={processing || isCompressingAnyImage}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                                            style={{ backgroundColor: BRAND_GREEN }}
                                        >
                                            {processing ? (
                                                'Registrando...'
                                            ) : isCompressingAnyImage ? (
                                                'Optimizando imágenes...'
                                            ) : (
                                                <>
                                                    <Briefcase className="h-4 w-4" strokeWidth={1.75} />
                                                    Registrar maleta
                                                </>
                                            )}
                                        </button>
                                    </form>

                                    <div className="mt-5 flex items-start gap-3 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
                                        <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                                        <p>Registrar correctamente la maleta ayuda a mantener un mejor control y seguridad durante el viaje.</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                                    <div className="flex items-center gap-2">
                                        <Briefcase className="h-5 w-5 text-green-700" strokeWidth={1.75} />
                                        <h3 className="font-semibold text-gray-900">Resumen de tu maleta</h3>
                                    </div>
                                    <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                                        {sidebarEquipajes.length} {sidebarEquipajes.length === 1 ? 'maleta registrada' : 'maletas registradas'}
                                    </span>
                                </div>
                                <div className="space-y-3 p-5">
                                    {sidebarEquipajes.length === 0 ? (
                                        <p className="text-sm text-gray-500">
                                            Aún no hay maleta registrada. Completa el formulario para ver el resumen aquí.
                                        </p>
                                    ) : (
                                        sidebarEquipajes.map((equipaje) => (
                                            <div key={equipaje.id} className="rounded-xl border border-gray-100 p-4">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-start gap-3">
                                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                                                            <Briefcase className="h-5 w-5" strokeWidth={1.75} />
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-gray-900">
                                                                {optionLabel(tiposMaleta, equipaje.tip_maleta, 'Maleta registrada')}
                                                            </p>
                                                            <p className="text-xs text-gray-500">{equipaje.hijo?.nombres}</p>
                                                        </div>
                                                    </div>
                                                    <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                                                        Registrada
                                                    </span>
                                                </div>

                                                <ul className="mt-3 space-y-1.5 text-sm text-gray-600">
                                                    {equipaje.color && (
                                                        <li className="flex items-center gap-2">
                                                            <span
                                                                className="h-3 w-3 shrink-0 rounded-full border border-gray-200"
                                                                style={{ backgroundColor: colorHex(equipaje.color) }}
                                                                aria-hidden="true"
                                                            />
                                                            Color: {equipaje.color}
                                                        </li>
                                                    )}
                                                    {equipaje.marca && (
                                                        <li className="flex items-center gap-2">
                                                            <Tag className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                                                            Marca: {equipaje.marca}
                                                        </li>
                                                    )}
                                                    {equipaje.num_etiqueta && (
                                                        <li className="flex items-center gap-2">
                                                            <Tag className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                                                            Etiqueta: {equipaje.num_etiqueta}
                                                        </li>
                                                    )}
                                                    {equipaje.lugar_regis && (
                                                        <li className="flex items-center gap-2">
                                                            <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                                                            Lugar: {optionLabel(lugaresRegistro, equipaje.lugar_regis)}
                                                        </li>
                                                    )}
                                                    {equipaje.caracteristicas && (
                                                        <li className="flex items-start gap-2">
                                                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                                                            <span className="line-clamp-2">
                                                                Características: {equipaje.caracteristicas}
                                                            </span>
                                                        </li>
                                                    )}
                                                </ul>

                                                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-gray-500">
                                                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                                                    {formatRelativeFromNow(equipaje.updated_at || equipaje.created_at)}
                                                </p>

                                                <div className="mt-3 flex gap-2">
                                                    <SecondaryButton
                                                        onClick={() => openEditModal(equipaje)}
                                                        className="flex-1 justify-center py-1.5 text-xs"
                                                    >
                                                        Editar
                                                    </SecondaryButton>
                                                    <DangerButton
                                                        type="button"
                                                        onClick={() => handleDelete(equipaje)}
                                                        disabled={deletingEquipaje === equipaje.id}
                                                        className="flex-1 justify-center py-1.5 text-xs"
                                                    >
                                                        {deletingEquipaje === equipaje.id ? 'Eliminando...' : 'Eliminar'}
                                                    </DangerButton>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                                <div className="px-5 py-4">
                                    <div className="mb-3 flex items-center gap-2">
                                        <MapPin className="h-5 w-5 text-green-700" strokeWidth={1.75} />
                                        <h3 className="font-semibold text-gray-900">Última ubicación registrada</h3>
                                    </div>

                                    {!locationHijo ? (
                                        <p className="text-sm text-gray-500">Selecciona un alumno para ver su ubicación de trazabilidad.</p>
                                    ) : locationLoading ? (
                                        <p className="text-sm text-gray-500">Consultando ubicación...</p>
                                    ) : hasCoords ? (
                                        <>
                                            <p className="font-medium text-gray-900">
                                                {locationTitle(lastLocation.descripcion, 'Ubicación registrada')}
                                            </p>
                                            <p className="mt-1 text-sm text-gray-500">{currentAddress}</p>
                                            <p className="mt-1 text-xs text-gray-400">{formatLocationTime(lastLocation.timestamp)}</p>

                                            <div className="mt-3 h-40 overflow-hidden rounded-xl">
                                                <ErrorBoundary>
                                                    <InteractiveMap
                                                        latitude={lastLocation.latitude}
                                                        longitude={lastLocation.longitude}
                                                        zoom={15}
                                                        height="160px"
                                                        markers={mapMarkers}
                                                        showControls={false}
                                                        showExternalLink={false}
                                                        className="h-full w-full"
                                                    />
                                                </ErrorBoundary>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => setShowLocationModal(true)}
                                                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-green-600 px-4 py-2 text-sm font-medium text-green-700 transition hover:bg-green-50"
                                            >
                                                <MapPin className="h-4 w-4" strokeWidth={1.75} />
                                                Ver en mapa
                                            </button>
                                        </>
                                    ) : (
                                        <p className="text-sm text-gray-500">
                                            Aún no se ha registrado la ubicación de {locationHijo.nombres}.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="rounded-xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
                                <div className="flex items-start gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                                        <Bell className="h-4 w-4" strokeWidth={1.75} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900">
                                            Te notificaremos si hay un cambio importante
                                        </p>
                                        <p className="mt-1 text-sm text-gray-500">
                                            Activa las notificaciones en tu perfil para mantenerte informado en todo momento.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Modal show={showEditModal} onClose={closeModals}>
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();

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
                        formData.append('num_etiqueta', data.num_etiqueta || '');
                        formData.append('color', data.color || '');
                        formData.append('caracteristicas', data.caracteristicas || '');
                        formData.append('marca', data.marca || '');
                        formData.append('lugar_regis', data.lugar_regis || '');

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
                            },
                        });
                    }}
                    encType="multipart/form-data"
                    className="p-6"
                >
                    <h2 className="mb-4 text-lg font-medium text-gray-900">
                        Editar Equipaje #{selectedEquipaje?.id}
                    </h2>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <InputLabel htmlFor="edit_tip_maleta" value="Tipo de Maleta" />
                            <SelectInput
                                id="edit_tip_maleta"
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
                            <InputLabel htmlFor="edit_num_etiqueta" value="Etiqueta / Identificador" />
                            <TextInput
                                id="edit_num_etiqueta"
                                value={data.num_etiqueta}
                                onChange={(e) => setData('num_etiqueta', e.target.value)}
                                className="mt-1 block w-full"
                                maxLength="100"
                            />
                            <InputError message={errors.num_etiqueta} className="mt-2" />
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <InputLabel htmlFor="edit_color" value="Color" />
                            <SelectInput
                                id="edit_color"
                                value={data.color}
                                onChange={(e) => setData('color', e.target.value)}
                                className="mt-1 block w-full"
                            >
                                <option value="">Seleccionar color</option>
                                {colorOptions.map((color) => (
                                    <option key={color.value} value={color.value}>
                                        {color.value}
                                    </option>
                                ))}
                            </SelectInput>
                            <InputError message={errors.color} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="edit_marca" value="Marca" />
                            <TextInput
                                id="edit_marca"
                                value={data.marca}
                                onChange={(e) => setData('marca', e.target.value)}
                                className="mt-1 block w-full"
                                maxLength="100"
                                placeholder="Ej. Samsonite, American"
                            />
                            <InputError message={errors.marca} className="mt-2" />
                        </div>
                    </div>

                    <div className="mt-4">
                        <InputLabel htmlFor="edit_lugar_regis" value="Lugar de registro" />
                        <SelectInput
                            id="edit_lugar_regis"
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

                    <div className="mt-4">
                        <InputLabel htmlFor="edit_caracteristicas" value="Características" />
                        <textarea
                            id="edit_caracteristicas"
                            value={data.caracteristicas}
                            onChange={(e) => setData('caracteristicas', e.target.value.slice(0, CARACTERISTICAS_MAX))}
                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            rows="3"
                            maxLength={CARACTERISTICAS_MAX}
                        />
                        <div className="mt-1 flex justify-end">
                            <p className="text-xs text-gray-400">
                                {(data.caracteristicas || '').length}/{CARACTERISTICAS_MAX}
                            </p>
                        </div>
                        <InputError message={errors.caracteristicas} className="mt-2" />
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div>
                            <InputLabel htmlFor="edit_images" value="Vista frontal completa" />
                            {selectedEquipaje?.images && (
                                <div className="mb-2">
                                    <p className="mb-1 text-sm text-gray-600">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images}`} alt="Imagen actual 1" className="h-16 w-16 rounded border object-cover" />
                                </div>
                            )}
                            <input
                                id="edit_images"
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={(e) => handleImageChange('images', e.target.files[0] || null)}
                                className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:rounded-full file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                            />
                            {compressingImages.images && (
                                <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                            )}
                            {imagePreviews.images && (
                                <div className="mt-2">
                                    <p className="mb-1 text-sm text-gray-600">Nueva imagen:</p>
                                    <img src={imagePreviews.images} alt="Vista previa nueva 1" className="h-16 w-16 rounded border object-cover" />
                                </div>
                            )}
                            <InputError message={errors.images} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="edit_images1" value="Vista Lateral completa" />
                            {selectedEquipaje?.images1 && (
                                <div className="mb-2">
                                    <p className="mb-1 text-sm text-gray-600">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images1}`} alt="Imagen actual 2" className="h-16 w-16 rounded border object-cover" />
                                </div>
                            )}
                            <input
                                id="edit_images1"
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={(e) => handleImageChange('images1', e.target.files[0] || null)}
                                className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:rounded-full file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                            />
                            {compressingImages.images1 && (
                                <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                            )}
                            {imagePreviews.images1 && (
                                <div className="mt-2">
                                    <p className="mb-1 text-sm text-gray-600">Nueva imagen:</p>
                                    <img src={imagePreviews.images1} alt="Vista previa nueva 2" className="h-16 w-16 rounded border object-cover" />
                                </div>
                            )}
                            <InputError message={errors.images1} className="mt-2" />
                        </div>

                        <div>
                            <InputLabel htmlFor="edit_images2" value="Vista de cierres / candado" />
                            {selectedEquipaje?.images2 && (
                                <div className="mb-2">
                                    <p className="mb-1 text-sm text-gray-600">Imagen actual:</p>
                                    <img src={`/${selectedEquipaje.images2}`} alt="Imagen actual 3" className="h-16 w-16 rounded border object-cover" />
                                </div>
                            )}
                            <input
                                id="edit_images2"
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={(e) => handleImageChange('images2', e.target.files[0] || null)}
                                className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:rounded-full file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                            />
                            {compressingImages.images2 && (
                                <p className="mt-1 text-xs text-amber-600">Optimizando imagen...</p>
                            )}
                            {imagePreviews.images2 && (
                                <div className="mt-2">
                                    <p className="mb-1 text-sm text-gray-600">Nueva imagen:</p>
                                    <img src={imagePreviews.images2} alt="Vista previa nueva 3" className="h-16 w-16 rounded border object-cover" />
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
                            {processing ? 'Actualizando...' : isCompressingAnyImage ? 'Optimizando imágenes...' : 'Actualizar Equipaje'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

            <LocationModal
                isOpen={showLocationModal}
                onClose={() => setShowLocationModal(false)}
                selectedChild={locationHijo}
                lastLocation={lastLocation}
                setLastLocation={setLastLocation}
                currentAddress={currentAddress}
                setCurrentAddress={setCurrentAddress}
                lastUpdate={lastUpdate}
                setLastUpdate={setLastUpdate}
                locationLoading={locationLoading}
                setLocationLoading={setLocationLoading}
                locationError={locationError}
                setLocationError={setLocationError}
            />
        </AuthenticatedLayout>
    );
}
