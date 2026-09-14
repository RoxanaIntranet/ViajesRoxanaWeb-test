import React, { useEffect, useMemo, useRef, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import { Button, FormError } from '@/Components/ui';
import {
    ChoiceChips,
    Field,
    FormInput,
    FormSelect,
    FormTextarea,
} from '@/Pages/PerfilHijo/formUi';
import { showDelete, showSuccess, showError } from '@/utils/swal';
import {
    compressImageToMaxSize,
    readFileAsDataUrl,
    EQUIPAGE_IMAGE_MAX_BYTES,
    EQUIPAGE_IMAGE_MAX_DIMENSION,
} from '@/utils/compressImageToMaxSize';
import {
    ArrowLeft,
    Briefcase,
    Camera,
    Check,
    ChevronDown,
    Clock,
    Download,
    FileText,
    MapPin,
    Tag,
} from 'lucide-react';

const CARACTERISTICAS_MAX = 120;

function emptyPhotos() {
    return { images: null, images1: null, images2: null };
}

function emptyCompressing() {
    return { images: false, images1: false, images2: false };
}

const NORMAS_URL =
    'https://drive.google.com/file/d/1Pmn-F4dg1XzQ6TFRwomVZTMavj0mFhlJ/view?usp=drive_link';

const TIPOS_MALETA = [
    {
        value: 'Maleta de 8 kg',
        title: 'Maleta de mano',
        hint: 'Hasta 8 kg · va en la cabina',
    },
    {
        value: 'Maleta de 23 kg',
        title: 'Maleta grande',
        hint: 'Hasta 23 kg · va en la bodega',
    },
];

const LUGARES_REGISTRO = [
    { value: 'casa', label: 'Casa' },
    { value: 'colegio', label: 'Colegio' },
    { value: 'aeropuerto', label: 'Aeropuerto' },
];

const COLORES_MALETA = [
    { value: 'Negro', hex: '#111827' },
    { value: 'Azul', hex: '#2563eb' },
    { value: 'Rojo', hex: '#dc2626' },
    { value: 'Verde', hex: '#16a34a' },
    { value: 'Gris', hex: '#6b7280' },
    { value: 'Blanco', hex: '#f9fafb' },
    { value: 'Amarillo', hex: '#eab308' },
    { value: 'Naranja', hex: '#ea580c' },
    { value: 'Morado', hex: '#7c3aed' },
    { value: 'Rosa', hex: '#db2777' },
    { value: 'Marrón', hex: '#92400e' },
    { value: 'Celeste', hex: '#0ea5e9' },
];

const FOTO_SLOTS = [
    { field: 'images', title: 'Frente', hint: 'De frente' },
    { field: 'images1', title: 'Lado', hint: 'De lado' },
    { field: 'images2', title: 'Cierre', hint: 'Candado' },
];

function optimizeEquipajeImage(file) {
    return compressImageToMaxSize(file, {
        maxBytes: EQUIPAGE_IMAGE_MAX_BYTES,
        maxDimension: EQUIPAGE_IMAGE_MAX_DIMENSION,
        alwaysOptimize: true,
        fileNameBase: 'equipaje',
        maxSizeLabel: 'un tamaño válido',
    });
}

function firstName(nombres) {
    return (nombres || '').trim().split(/\s+/)[0] || '';
}

function colorHex(colorName) {
    return COLORES_MALETA.find((color) => color.value === colorName)?.hex || '#9ca3af';
}

function tipoMaleta(value) {
    return TIPOS_MALETA.find((tipo) => tipo.value === value) || null;
}

function lugarLabel(value) {
    return LUGARES_REGISTRO.find((lugar) => lugar.value === value)?.label || value || '';
}

function formatRelativeFromNow(dateString) {
    if (!dateString) {
        return null;
    }

    const minutes = Math.max(0, Math.round((Date.now() - new Date(dateString).getTime()) / 60000));

    if (minutes < 1) {
        return 'Hace un momento';
    }
    if (minutes === 1) {
        return 'Hace 1 min';
    }
    if (minutes < 60) {
        return `Hace ${minutes} min`;
    }

    const hours = Math.round(minutes / 60);
    if (hours < 24) {
        return `Hace ${hours} h`;
    }

    return `El ${new Date(dateString).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}`;
}

function scrollToId(id) {
    requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
}

function PhotoSlot({ id, title, hint, preview, existingUrl, compressing, error, onFile }) {
    const inputRef = useRef(null);
    const displayUrl = preview || existingUrl;
    const hasPhoto = Boolean(displayUrl);

    return (
        <div>
            <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className={`relative flex min-h-[104px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed px-2 py-3 text-center transition sm:min-h-[132px] ${
                    hasPhoto
                        ? 'border-emerald-300 bg-emerald-50'
                        : error
                            ? 'border-red-300 bg-red-50'
                            : 'border-gray-200 bg-gray-50 hover:border-brand/50 hover:bg-red-50/40'
                }`}
            >
                {hasPhoto ? (
                    <>
                        <img
                            src={displayUrl}
                            alt={`Foto ${title}`}
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/25" aria-hidden />
                        <span className="relative z-10 mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">
                            <Check className="h-3 w-3" strokeWidth={3} />
                            {title}
                        </span>
                        <span className="relative z-10 text-[11px] font-semibold text-white drop-shadow sm:text-xs">
                            {compressing ? 'Cargando...' : 'Cambiar foto'}
                        </span>
                    </>
                ) : (
                    <>
                        <p className="text-sm font-bold text-gray-800">{title}</p>
                        <Camera className="my-1.5 h-6 w-6 text-gray-400" strokeWidth={1.75} />
                        <span className="text-[11px] leading-snug text-gray-500 sm:text-xs">
                            {compressing ? 'Cargando foto...' : hint}
                        </span>
                    </>
                )}
            </button>
            {/* Sin capture: en el celular el padre puede tomar foto o elegir de la galería. */}
            <input
                ref={inputRef}
                id={id}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                    onFile(event.target.files?.[0] || null);
                    event.target.value = '';
                }}
            />
            <FormError message={error} className="mt-1 text-sm" />
        </div>
    );
}

function MaletaFields({
    idPrefix,
    data,
    setData,
    errors,
    previews,
    existingUrls = emptyPhotos(),
    compressing,
    onImage,
    showStudentSelect = false,
    hijos = [],
    isTc = false,
    showExtra,
    setShowExtra,
    photoError,
}) {
    const colorOptions = useMemo(() => {
        if (data.color && !COLORES_MALETA.some((color) => color.value === data.color)) {
            return [...COLORES_MALETA, { value: data.color, hex: '#9ca3af' }];
        }
        return COLORES_MALETA;
    }, [data.color]);

    const lugarOptions = useMemo(() => {
        if (data.lugar_regis && !LUGARES_REGISTRO.some((lugar) => lugar.value === data.lugar_regis)) {
            return [...LUGARES_REGISTRO, { value: data.lugar_regis, label: data.lugar_regis }];
        }
        return LUGARES_REGISTRO;
    }, [data.lugar_regis]);

    const photosReady = FOTO_SLOTS.filter(({ field }) => (
        data[field] instanceof File || Boolean(existingUrls[field]) || Boolean(previews[field])
    )).length;

    return (
        <div className="space-y-5">
            {showStudentSelect && (
                <Field
                    label={isTc ? 'Alumno' : '¿De quién es la maleta?'}
                    htmlFor={`${idPrefix}-hijo_id`}
                    error={errors.hijo_id}
                >
                    <FormSelect
                        id={`${idPrefix}-hijo_id`}
                        value={data.hijo_id || ''}
                        onChange={(e) => setData('hijo_id', e.target.value)}
                        required
                    >
                        <option value="">{isTc ? 'Elige un alumno' : 'Elige a tu hijo'}</option>
                        {hijos.map((hijo) => (
                            <option key={hijo.id} value={hijo.id}>
                                {hijo.nombres}
                            </option>
                        ))}
                    </FormSelect>
                </Field>
            )}

            <fieldset>
                <legend className="mb-2 text-lg font-semibold text-gray-800">Tipo de maleta</legend>
                <div className="grid grid-cols-2 gap-2">
                    {TIPOS_MALETA.map((tipo) => {
                        const selected = data.tip_maleta === tipo.value;

                        return (
                            <button
                                key={tipo.value}
                                type="button"
                                onClick={() => setData('tip_maleta', tipo.value)}
                                className={`min-h-[72px] rounded-xl border-2 px-3 py-2.5 text-left transition ${
                                    selected
                                        ? 'border-brand bg-red-50 text-brand-dark'
                                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                <span className="block text-sm font-bold sm:text-base">{tipo.title}</span>
                                <span className="mt-0.5 block text-[11px] font-medium leading-snug text-gray-500 sm:text-xs">
                                    {tipo.hint}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <FormError message={errors.tip_maleta} />
            </fieldset>

            <fieldset>
                <legend className="mb-2 text-lg font-semibold text-gray-800">Color</legend>
                <p className="mb-2 text-sm text-gray-600">
                    {data.color ? `Elegiste: ${data.color}` : 'Toca el color que más se parece.'}
                </p>
                <div className="grid grid-cols-6 gap-2 sm:flex sm:flex-wrap">
                    {colorOptions.map((color) => {
                        const selected = data.color === color.value;

                        return (
                            <button
                                key={color.value}
                                type="button"
                                aria-label={color.value}
                                aria-pressed={selected}
                                onClick={() => setData('color', color.value)}
                                className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:h-12 sm:w-12 ${
                                    selected ? 'ring-2 ring-brand ring-offset-2' : 'hover:scale-105'
                                }`}
                            >
                                <span
                                    className="h-8 w-8 rounded-full border border-black/15 sm:h-9 sm:w-9"
                                    style={{ backgroundColor: color.hex }}
                                    aria-hidden
                                />
                            </button>
                        );
                    })}
                </div>
                <FormError message={errors.color} />
            </fieldset>

            <Field
                label="¿Dónde la entregarás?"
                htmlFor={`${idPrefix}-lugar`}
                optional
                error={errors.lugar_regis}
            >
                <ChoiceChips
                    id={`${idPrefix}-lugar`}
                    name={`${idPrefix}-lugar`}
                    value={data.lugar_regis}
                    onChange={(value) => setData('lugar_regis', value)}
                    options={lugarOptions}
                    className="grid-cols-3"
                />
            </Field>

            <div id={`${idPrefix}-fotos`}>
                <div className="mb-2 flex items-end justify-between gap-3">
                    <div>
                        <p className="text-lg font-semibold text-gray-800">Fotos de la maleta</p>
                        <p className="text-sm text-gray-600">Toca cada recuadro para subirla.</p>
                    </div>
                    <span className={`shrink-0 text-sm font-bold ${photosReady === 3 ? 'text-emerald-700' : 'text-brand-dark'}`}>
                        {photosReady} de 3
                    </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    {FOTO_SLOTS.map((slot) => (
                        <PhotoSlot
                            key={slot.field}
                            id={`${idPrefix}-${slot.field}`}
                            title={slot.title}
                            hint={slot.hint}
                            preview={previews[slot.field]}
                            existingUrl={existingUrls[slot.field]}
                            compressing={compressing[slot.field]}
                            error={errors[slot.field]}
                            onFile={(file) => onImage(slot.field, file)}
                        />
                    ))}
                </div>
                <FormError message={photoError} className="mt-2" />
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50/80">
                <button
                    type="button"
                    onClick={() => setShowExtra((open) => !open)}
                    className="flex min-h-[52px] w-full items-center justify-between px-4 py-3 text-left"
                    aria-expanded={showExtra}
                >
                    <span className="text-base font-semibold text-gray-800">
                        Más datos (opcional)
                    </span>
                    <ChevronDown
                        className={`h-5 w-5 text-gray-500 transition ${showExtra ? 'rotate-180' : ''}`}
                        strokeWidth={2}
                    />
                </button>
                {showExtra && (
                    <div className="space-y-4 border-t border-gray-100 px-4 pb-4 pt-3">
                        <Field label="Marca" htmlFor={`${idPrefix}-marca`} optional error={errors.marca}>
                            <FormInput
                                id={`${idPrefix}-marca`}
                                value={data.marca}
                                onChange={(e) => setData('marca', e.target.value)}
                                maxLength={100}
                                placeholder="Ej. Samsonite"
                            />
                        </Field>
                        <Field
                            label="Etiqueta o nombre escrito"
                            htmlFor={`${idPrefix}-num_etiqueta`}
                            optional
                            info="Si la maleta tiene una etiqueta o un nombre pegado, escríbelo aquí."
                            error={errors.num_etiqueta}
                        >
                            <FormInput
                                id={`${idPrefix}-num_etiqueta`}
                                value={data.num_etiqueta}
                                onChange={(e) => setData('num_etiqueta', e.target.value)}
                                maxLength={100}
                                placeholder="Ej. MF-01 o etiqueta azul"
                            />
                        </Field>
                        <Field
                            label="Señas para reconocerla"
                            htmlFor={`${idPrefix}-caracteristicas`}
                            optional
                            error={errors.caracteristicas}
                        >
                            <FormTextarea
                                id={`${idPrefix}-caracteristicas`}
                                value={data.caracteristicas}
                                onChange={(e) => setData('caracteristicas', e.target.value.slice(0, CARACTERISTICAS_MAX))}
                                rows={3}
                                maxLength={CARACTERISTICAS_MAX}
                                placeholder="Ej. Cinta roja en el asa o un sticker."
                            />
                            <p className="mt-1 text-right text-xs text-gray-400">
                                {(data.caracteristicas || '').length}/{CARACTERISTICAS_MAX}
                            </p>
                        </Field>
                    </div>
                )}
            </div>
        </div>
    );
}

function BagCard({ equipaje, onEdit, onDelete, deleting, compact = false }) {
    const tipo = tipoMaleta(equipaje.tip_maleta);

    return (
        <div className={`rounded-xl border border-gray-100 bg-white p-4 ${compact ? 'min-w-[260px] shrink-0 lg:min-w-0' : ''}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-brand">
                        <Briefcase className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                        <p className="font-semibold text-gray-900">
                            {tipo?.title || equipaje.tip_maleta || 'Maleta'}
                        </p>
                        <p className="truncate text-xs text-gray-500">{equipaje.hijo?.nombres}</p>
                    </div>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    Lista
                </span>
            </div>

            <ul className="mt-3 space-y-1.5 text-sm text-gray-600">
                {equipaje.color && (
                    <li className="flex items-center gap-2">
                        <span
                            className="h-3 w-3 shrink-0 rounded-full border border-gray-200"
                            style={{ backgroundColor: colorHex(equipaje.color) }}
                            aria-hidden
                        />
                        {equipaje.color}
                    </li>
                )}
                {equipaje.marca && (
                    <li className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                        {equipaje.marca}
                    </li>
                )}
                {equipaje.num_etiqueta && (
                    <li className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                        {equipaje.num_etiqueta}
                    </li>
                )}
                {equipaje.lugar_regis && (
                    <li className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" strokeWidth={1.75} />
                        {lugarLabel(equipaje.lugar_regis)}
                    </li>
                )}
            </ul>

            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-gray-500">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                {formatRelativeFromNow(equipaje.updated_at || equipaje.created_at)}
            </p>

            <div className="mt-3 flex gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] flex-1"
                    onClick={() => onEdit(equipaje)}
                >
                    Editar
                </Button>
                <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    className="min-h-[44px] flex-1"
                    disabled={deleting}
                    onClick={() => onDelete(equipaje)}
                >
                    {deleting ? 'Eliminando...' : 'Eliminar'}
                </Button>
            </div>
        </div>
    );
}

function SubmitBar({ processing, compressing, label }) {
    const busy = processing || compressing;
    const text = processing ? 'Guardando...' : compressing ? 'Cargando fotos...' : label;

    return (
        <>
            <div className="h-28 lg:hidden" aria-hidden />
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-100 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pr-[5.5rem] pt-3 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-sm lg:static lg:mt-2 lg:border-0 lg:bg-transparent lg:p-0 lg:pr-0 lg:shadow-none lg:backdrop-blur-none">
                <Button
                    type="submit"
                    fullWidth
                    loading={busy}
                    loadingText={text}
                    className="min-h-[52px] gap-2 text-base"
                >
                    <Briefcase className="h-4 w-4" strokeWidth={2} />
                    {label}
                </Button>
            </div>
        </>
    );
}

export default function Index({ hijos, selectedHijo, hijoParam, isTc = false, subgrupoParam = null }) {
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedEquipaje, setSelectedEquipaje] = useState(null);
    const [deletingEquipaje, setDeletingEquipaje] = useState(null);
    const [createPreviews, setCreatePreviews] = useState(emptyPhotos);
    const [editPreviews, setEditPreviews] = useState(emptyPhotos);
    const [createCompressing, setCreateCompressing] = useState(emptyCompressing);
    const [editCompressing, setEditCompressing] = useState(emptyCompressing);
    const [showCreateExtra, setShowCreateExtra] = useState(false);
    const [showEditExtra, setShowEditExtra] = useState(false);
    const [createPhotoError, setCreatePhotoError] = useState('');
    const [editPhotoError, setEditPhotoError] = useState('');

    const initialHijoId = selectedHijo?.id
        ? String(selectedHijo.id)
        : hijos.length === 1
            ? String(hijos[0].id)
            : '';

    const {
        data,
        setData,
        post,
        processing,
        errors,
        reset,
    } = useForm({
        hijo_id: initialHijoId,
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

    const editForm = useForm({
        _method: 'PUT',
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

    const studentName = firstName(locationHijo?.nombres) || locationHijo?.nombres || '';
    const isCompressingCreate = Object.values(createCompressing).some(Boolean);
    const isCompressingEdit = Object.values(editCompressing).some(Boolean);
    const hasBags = sidebarEquipajes.length > 0;
    const submitLabel = hasBags ? 'Registrar otra maleta' : 'Registrar maleta';

    const resetCreateForm = () => {
        reset();
        setCreatePreviews(emptyPhotos());
        setCreateCompressing(emptyCompressing());
        setCreatePhotoError('');
        setShowCreateExtra(false);
        if (initialHijoId) {
            setData('hijo_id', initialHijoId);
        }
    };

    const closeEditModal = () => {
        setShowEditModal(false);
        setSelectedEquipaje(null);
        setEditPreviews(emptyPhotos());
        setEditCompressing(emptyCompressing());
        setEditPhotoError('');
        editForm.reset();
    };

    const openEditModal = (equipaje) => {
        setSelectedEquipaje(equipaje);
        editForm.setData({
            _method: 'PUT',
            tip_maleta: equipaje.tip_maleta || 'Maleta de 8 kg',
            num_etiqueta: equipaje.num_etiqueta || '',
            color: equipaje.color || '',
            caracteristicas: equipaje.caracteristicas || '',
            marca: equipaje.marca || '',
            images: null,
            images1: null,
            images2: null,
            lugar_regis: equipaje.lugar_regis || '',
        });
        setEditPreviews(emptyPhotos());
        setShowEditExtra(Boolean(equipaje.marca || equipaje.num_etiqueta || equipaje.caracteristicas));
        setEditPhotoError('');
        setShowEditModal(true);
    };

    const handleImageChange = async (field, file, setFormData, setPreviews, setCompressing) => {
        if (!file) {
            setFormData(field, null);
            setPreviews((prev) => ({ ...prev, [field]: null }));
            setCompressing((prev) => ({ ...prev, [field]: false }));
            return;
        }

        setCompressing((prev) => ({ ...prev, [field]: true }));

        try {
            const optimizedFile = await optimizeEquipajeImage(file);
            const previewUrl = await readFileAsDataUrl(optimizedFile);
            setFormData(field, optimizedFile);
            setPreviews((prev) => ({ ...prev, [field]: previewUrl }));
        } catch (error) {
            setFormData(field, null);
            setPreviews((prev) => ({ ...prev, [field]: null }));
            showError('No se pudo usar esa foto', error.message || 'Elige otra imagen e inténtalo de nuevo.');
        } finally {
            setCompressing((prev) => ({ ...prev, [field]: false }));
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!data.hijo_id && !selectedHijo && !hijoParam) {
            showError('Falta elegir al hijo', 'Elige a qué hijo pertenece esta maleta.');
            scrollToId('create-hijo_id');
            return;
        }

        if (isCompressingCreate) {
            showError('Fotos en proceso', 'Espera a que terminen de cargar las fotos.');
            return;
        }

        const missingPhotos = FOTO_SLOTS.some(({ field }) => !(data[field] instanceof File));
        if (missingPhotos) {
            setCreatePhotoError('Faltan fotos. Toca los 3 recuadros: frente, lado y cierre.');
            scrollToId('create-fotos');
            return;
        }

        const oversized = FOTO_SLOTS.some(({ field }) => data[field]?.size > EQUIPAGE_IMAGE_MAX_BYTES);
        if (oversized) {
            setCreatePhotoError('Alguna foto no se cargó bien. Tómalas otra vez.');
            scrollToId('create-fotos');
            return;
        }

        setCreatePhotoError('');

        post(route('equipaje.store', queryParams), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                showSuccess('Maleta registrada', 'Ya puedes verla en la lista. Si tienes otra, regístrala también.');
                resetCreateForm();
            },
            onError: (serverErrors) => {
                if (serverErrors?.images || serverErrors?.images1 || serverErrors?.images2) {
                    scrollToId('create-fotos');
                }
                showError('No se pudo registrar', 'Revisa los datos marcados en rojo e inténtalo de nuevo.');
            },
        });
    };

    const handleEditSubmit = (event) => {
        event.preventDefault();

        if (isCompressingEdit) {
            showError('Fotos en proceso', 'Espera a que terminen de cargar las fotos.');
            return;
        }

        setEditPhotoError('');

        editForm.post(route('equipaje.update', { equipaje: selectedEquipaje.id, ...queryParams }), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                showSuccess('Maleta actualizada', 'Los cambios ya quedaron guardados.');
                closeEditModal();
            },
            onError: () => {
                showError('No se pudo guardar', 'Revisa los datos marcados en rojo e inténtalo de nuevo.');
            },
        });
    };

    const handleDelete = async (equipaje) => {
        const result = await showDelete(
            '¿Eliminar esta maleta?',
            `Se quitará la maleta de ${equipaje?.hijo?.nombres || 'tu hijo'}. Esta acción no se puede deshacer.`
        );

        if (!result.isConfirmed) {
            return;
        }

        setDeletingEquipaje(equipaje.id);
        router.delete(route('equipaje.destroy', { equipaje: equipaje.id, ...queryParams }), {
            preserveScroll: true,
            onSuccess: () => {
                showSuccess('Maleta eliminada', 'Ya no aparece en la lista.');
                closeEditModal();
                setDeletingEquipaje(null);
            },
            onError: () => {
                showError('No se pudo eliminar', 'Inténtalo de nuevo en un momento.');
                setDeletingEquipaje(null);
            },
        });
    };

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

    useEffect(() => {
        if (errors.marca || errors.num_etiqueta || errors.caracteristicas) {
            setShowCreateExtra(true);
        }
    }, [errors.marca, errors.num_etiqueta, errors.caracteristicas]);

    useEffect(() => {
        if (editForm.errors.marca || editForm.errors.num_etiqueta || editForm.errors.caracteristicas) {
            setShowEditExtra(true);
        }
    }, [editForm.errors.marca, editForm.errors.num_etiqueta, editForm.errors.caracteristicas]);

    const bagsBlock = (
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 sm:px-5 sm:py-4">
                <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-brand" strokeWidth={1.75} />
                    <h2 className="font-semibold text-gray-900">
                        {studentName ? `Maletas de ${studentName}` : 'Maletas registradas'}
                    </h2>
                </div>
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-brand-dark">
                    {sidebarEquipajes.length}
                </span>
            </div>
            <div className="p-4 sm:p-5">
                {hasBags ? (
                    <div className="flex gap-3 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                        {sidebarEquipajes.map((equipaje) => (
                            <BagCard
                                key={equipaje.id}
                                equipaje={equipaje}
                                compact
                                deleting={deletingEquipaje === equipaje.id}
                                onEdit={openEditModal}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>
                ) : (
                    <p className="text-sm leading-relaxed text-gray-500">
                        Aún no hay maletas. Completa el formulario y aparecerán aquí.
                    </p>
                )}
            </div>
        </section>
    );

    return (
        <AuthenticatedLayout>
            <Head title="Registrar maleta" />

            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                <Link
                    href={volverHref}
                    className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-brand transition-colors hover:text-brand-dark"
                >
                    <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                    Volver
                </Link>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                            {studentName ? `Maleta de ${studentName}` : 'Registrar maleta'}
                        </h1>
                        <p className="mt-1 text-sm leading-relaxed text-gray-600 sm:text-base">
                            Con las 3 fotos podemos reconocerla si se pierde en el viaje.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={openPdf}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            <FileText className="h-4 w-4" strokeWidth={1.75} />
                            Descargar PDF
                        </button>
                        <a
                            href={NORMAS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            <Download className="h-4 w-4" strokeWidth={1.75} />
                            Normas
                        </a>
                    </div>
                </div>

                {hijos.length === 0 ? (
                    <div className="mt-6 rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-gray-100">
                        <p className="text-base text-gray-700">
                            Primero vincula a tu hijo desde el inicio. Después podrás registrar su maleta.
                        </p>
                        <Link
                            href="/"
                            className="mt-4 inline-flex min-h-[44px] items-center font-semibold text-brand hover:text-brand-dark"
                        >
                            Ir al inicio
                        </Link>
                    </div>
                ) : (
                    <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
                        {hasBags && (
                            <div className="lg:col-start-3 lg:row-start-1">
                                {bagsBlock}
                            </div>
                        )}

                        <div className={hasBags ? 'lg:col-span-2 lg:col-start-1 lg:row-start-1' : 'lg:col-span-2'}>
                            <form
                                onSubmit={handleSubmit}
                                encType="multipart/form-data"
                                className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100 sm:p-6"
                            >
                                <div className="mb-5 hidden items-start gap-3 sm:flex">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-brand">
                                        <Briefcase className="h-5 w-5" strokeWidth={2} />
                                    </span>
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-900">Datos de la maleta</h2>
                                        <p className="mt-0.5 text-sm text-gray-600">
                                            Elige el tipo, el color y toma las 3 fotos.
                                        </p>
                                    </div>
                                </div>

                                <MaletaFields
                                    idPrefix="create"
                                    data={data}
                                    setData={setData}
                                    errors={errors}
                                    previews={createPreviews}
                                    compressing={createCompressing}
                                    onImage={(field, file) => handleImageChange(
                                        field,
                                        file,
                                        setData,
                                        setCreatePreviews,
                                        setCreateCompressing,
                                    )}
                                    showStudentSelect={!selectedHijo && hijos.length > 1}
                                    hijos={hijos}
                                    isTc={isTc}
                                    showExtra={showCreateExtra}
                                    setShowExtra={setShowCreateExtra}
                                    photoError={createPhotoError}
                                />

                                <SubmitBar
                                    processing={processing}
                                    compressing={isCompressingCreate}
                                    label={submitLabel}
                                />
                            </form>
                        </div>

                        {!hasBags && (
                            <div className="hidden lg:block">
                                {bagsBlock}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <Modal show={showEditModal} onClose={closeEditModal} maxWidth="2xl">
                <form onSubmit={handleEditSubmit} encType="multipart/form-data" className="p-5 sm:p-6">
                    <h2 className="text-lg font-bold text-gray-900">
                        Editar maleta{selectedEquipaje?.hijo?.nombres ? ` de ${firstName(selectedEquipaje.hijo.nombres)}` : ''}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                        Puedes cambiar los datos. Las fotos nuevas reemplazan a las anteriores.
                    </p>

                    <div className="mt-5">
                        <MaletaFields
                            idPrefix="edit"
                            data={editForm.data}
                            setData={editForm.setData}
                            errors={editForm.errors}
                            previews={editPreviews}
                            existingUrls={{
                                images: selectedEquipaje?.images_url || null,
                                images1: selectedEquipaje?.images1_url || null,
                                images2: selectedEquipaje?.images2_url || null,
                            }}
                            compressing={editCompressing}
                            onImage={(field, file) => handleImageChange(
                                field,
                                file,
                                editForm.setData,
                                setEditPreviews,
                                setEditCompressing,
                            )}
                            showExtra={showEditExtra}
                            setShowExtra={setShowEditExtra}
                            photoError={editPhotoError}
                        />
                    </div>

                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="secondary"
                            className="min-h-[48px]"
                            onClick={closeEditModal}
                            disabled={editForm.processing || isCompressingEdit}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            className="min-h-[48px]"
                            loading={editForm.processing || isCompressingEdit}
                            loadingText={isCompressingEdit ? 'Cargando fotos...' : 'Guardando...'}
                        >
                            Guardar cambios
                        </Button>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
