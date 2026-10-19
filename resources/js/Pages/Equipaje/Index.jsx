import React, { useMemo, useRef, useState } from 'react';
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
    Clock,
    FileText,
    MapPin,
    Tag,
} from 'lucide-react';

const CARACTERISTICAS_MAX = 500;

function emptyPhotos() {
    return { images: null, images1: null, images2: null };
}

function emptyCompressing() {
    return { images: false, images1: false, images2: false };
}

const TIPOS_MALETA = [
    {
        value: 'Maleta de 8 kg',
        title: 'Maleta de mano',
        hint: 'Para llevar en cabina',
    },
    {
        value: 'Maleta de 23 kg',
        title: 'Maleta grande',
        hint: 'Para llevar en bodega',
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
                aria-label={hasPhoto ? `Cambiar foto de ${title.toLowerCase()}` : `Agregar foto de ${title.toLowerCase()}`}
                onClick={() => inputRef.current?.click()}
                className={`relative flex min-h-[132px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-4 py-4 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 ${
                    hasPhoto
                        ? 'border-gray-300 bg-gray-50'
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
                        <span className="relative z-10 mb-2 inline-flex items-center gap-1.5 rounded-full bg-gray-900/90 px-3 py-1 text-sm font-bold text-white">
                            <Check className="h-4 w-4" strokeWidth={3} />
                            {title}
                        </span>
                        <span className="relative z-10 text-sm font-semibold text-white drop-shadow">
                            {compressing ? 'Cargando...' : 'Cambiar foto'}
                        </span>
                    </>
                ) : (
                    <>
                        <p className="text-lg font-bold text-gray-900">Foto de {title.toLowerCase()}</p>
                        <Camera className="my-2 h-8 w-8 text-brand" strokeWidth={1.75} />
                        <span className="text-base leading-snug text-gray-600">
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

function StepSection({ number, title, description, icon: Icon, children }) {
    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start gap-3 border-b border-gray-100 pb-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">
                    {number}
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        {Icon && <Icon className="h-5 w-5 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
                        <h2 className="text-xl font-bold text-gray-950">{title}</h2>
                    </div>
                    {description && <p className="mt-1 text-base leading-relaxed text-gray-600">{description}</p>}
                </div>
            </div>
            <div className="space-y-5">{children}</div>
        </section>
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
        <div className="space-y-4 sm:space-y-5">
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
                        <option value="">{isTc ? 'Seleccione un alumno' : 'Seleccione a su hijo(a)'}</option>
                        {hijos.map((hijo) => (
                            <option key={hijo.id} value={hijo.id}>
                                {hijo.nombres}
                            </option>
                        ))}
                    </FormSelect>
                </Field>
            )}

            <StepSection
                number="1"
                title="Elija la maleta"
                description="Seleccione el tipo y el color que más se parezcan."
                icon={Briefcase}
            >
            <fieldset>
                <legend className="mb-2 text-lg font-semibold text-gray-800">Tipo de maleta</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TIPOS_MALETA.map((tipo) => {
                        const selected = data.tip_maleta === tipo.value;

                        return (
                            <button
                                key={tipo.value}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setData('tip_maleta', tipo.value)}
                                className={`min-h-[84px] rounded-xl border-2 px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200 ${
                                    selected
                                        ? 'border-brand bg-red-50 text-brand-dark'
                                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                <span className="block text-lg font-bold">{tipo.title}</span>
                                <span className="mt-1 block text-base font-medium leading-snug text-gray-600">
                                    {tipo.hint}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <FormError message={errors.tip_maleta} />
            </fieldset>

            <Field
                label="Color"
                htmlFor={`${idPrefix}-color`}
                error={errors.color}
            >
                <div className="relative">
                    {data.color && (
                        <span
                            className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 rounded-full border border-black/15"
                            style={{ backgroundColor: colorHex(data.color) }}
                            aria-hidden
                        />
                    )}
                    <FormSelect
                        id={`${idPrefix}-color`}
                        value={data.color || ''}
                        onChange={(event) => setData('color', event.target.value)}
                        className={`min-h-[60px] text-lg ${data.color ? 'pl-11' : ''}`}
                    >
                        <option value="">Seleccione el color más parecido</option>
                        {colorOptions.map((color) => (
                            <option key={color.value} value={color.value}>
                                {color.value}
                            </option>
                        ))}
                    </FormSelect>
                </div>
            </Field>
            </StepSection>

            <StepSection
                number="2"
                title="Describe cómo reconocerla"
                description="Estos datos son opcionales, pero ayudan a distinguirla de otras maletas."
                icon={Tag}
            >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Marca" htmlFor={`${idPrefix}-marca`} optional error={errors.marca}>
                    <FormInput
                        id={`${idPrefix}-marca`}
                        value={data.marca}
                        onChange={(e) => setData('marca', e.target.value)}
                        maxLength={100}
                        placeholder="Ej. Samsonite"
                        className="min-h-[58px] text-lg"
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
                        className="min-h-[58px] text-lg"
                    />
                </Field>
            </div>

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
                    className="min-h-[112px] text-lg"
                />
                <p className="mt-1 text-right text-xs text-gray-400">
                    {(data.caracteristicas || '').length}/{CARACTERISTICAS_MAX}
                </p>
            </Field>
            </StepSection>

            <StepSection
                number="3"
                title="Indica dónde la entregarás"
                description="Si todavía no lo sabe, puede dejar esta parte sin marcar."
                icon={MapPin}
            >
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
                    className="grid-cols-1 sm:grid-cols-3"
                    buttonClassName="min-h-[60px] text-lg"
                />
            </Field>
            </StepSection>

            <StepSection
                number="4"
                title="Toma las tres fotos"
                description="Pulse cada recuadro. Puede tomar una foto o elegirla de su galería."
                icon={Camera}
            >
            <div id={`${idPrefix}-fotos`}>
                <div className="mb-4 flex flex-col items-start justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 sm:flex-row">
                    <div>
                        <p className="text-lg font-bold text-gray-900">Las tres fotos son obligatorias</p>
                        <p className="mt-1 text-base leading-relaxed text-gray-700">Necesitamos una del frente, una del lado y una del cierre o candado.</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-base font-bold text-brand shadow-sm">
                        {photosReady} de 3
                    </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            </StepSection>
        </div>
    );
}

function SimpleEquipajeFields({
    idPrefix, data, setData, errors, previews, existingUrl, compressing, onImage,
    showStudentSelect = false, hijos = [], photoError,
}) {
    const cameraRef = useRef(null);
    const galleryRef = useRef(null);
    const photoUrl = previews.images || existingUrl;
    const selectPhoto = (event) => {
        onImage('images', event.target.files?.[0] || null);
        event.target.value = '';
    };

    return (
        <div className="space-y-4">
            {showStudentSelect && <Field label="Estudiante" htmlFor={`${idPrefix}-hijo_id`} error={errors.hijo_id}>
                <FormSelect id={`${idPrefix}-hijo_id`} value={data.hijo_id || ''} onChange={(event) => setData('hijo_id', event.target.value)} required>
                    <option value="">Seleccione al estudiante</option>
                    {hijos.map((hijo) => <option key={hijo.id} value={hijo.id}>{hijo.nombres}</option>)}
                </FormSelect>
            </Field>}

            <section className="rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <fieldset id={`${idPrefix}-tipo`} className="mb-5">
                    <legend className="mb-2 font-semibold text-gray-900">¿La maleta es de mano o grande? *</legend>
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        {TIPOS_MALETA.map((tipo) => {
                            const selected = data.tip_maleta === tipo.value;
                            return <button key={tipo.value} type="button" aria-pressed={selected} onClick={() => setData('tip_maleta', tipo.value)} className={`min-h-14 rounded-xl border px-2 py-3 text-center font-semibold transition-colors sm:px-4 ${selected ? 'border-brand bg-red-50 text-brand-dark ring-1 ring-brand' : 'border-gray-300 bg-white text-gray-900 hover:border-brand'}`}>
                                {tipo.title}
                            </button>;
                        })}
                    </div>
                    <FormError message={errors.tip_maleta} className="mt-2" />
                </fieldset>

                <Field label="Descripción del equipaje *" htmlFor={`${idPrefix}-caracteristicas`} error={errors.caracteristicas}>
                    <p className="mb-2 text-sm leading-snug text-gray-600">Detalla artículos, cantidades y señas para reconocerla.</p>
                    <FormTextarea
                        id={`${idPrefix}-caracteristicas`}
                        value={data.caracteristicas || ''}
                        onChange={(event) => setData('caracteristicas', event.target.value.slice(0, CARACTERISTICAS_MAX))}
                        rows={5}
                        minLength={20}
                        maxLength={CARACTERISTICAS_MAX}
                        required
                        placeholder="Ej.: 5 polos, 2 pantalones y 1 casaca. Maleta azul con cinta roja en el asa y etiqueta con el nombre."
                        className="min-h-32"
                    />
                </Field>

                <div id={`${idPrefix}-fotos`} className="mt-6 border-t border-gray-100 pt-5">
                    <p className="font-semibold text-gray-900">Foto de la maleta *</p>
                    <p className="mt-1 text-sm text-gray-600">Foto completa de la maleta.</p>
                    {photoUrl && <img src={photoUrl} alt="Vista previa de la maleta" className="mt-3 h-44 w-full rounded-xl border border-gray-200 object-contain bg-gray-50" />}
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <button type="button" onClick={() => cameraRef.current?.click()} disabled={compressing.images} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"><Camera size={18} /> Tomar foto</button>
                        <button type="button" onClick={() => galleryRef.current?.click()} disabled={compressing.images} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50 disabled:opacity-60">Elegir imagen</button>
                    </div>
                    <input ref={cameraRef} id={`${idPrefix}-foto-camara`} type="file" accept="image/*" capture="environment" className="hidden" onChange={selectPhoto} />
                    <input ref={galleryRef} id={`${idPrefix}-foto-galeria`} type="file" accept="image/*" className="hidden" onChange={selectPhoto} />
                    {compressing.images && <p role="status" className="mt-2 text-center text-sm text-gray-600">Preparando la foto…</p>}
                    <FormError message={photoError || errors.images} className="mt-2 text-center" />
                </div>
            </section>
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
                <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
                    Registrada
                </span>
            </div>

            {equipaje.images_url && <img src={equipaje.images_url} alt={`Foto de ${tipo?.title?.toLowerCase() || 'la maleta'}`} className="mt-3 h-36 w-full rounded-xl border border-gray-200 bg-gray-50 object-contain" />}
            {equipaje.caracteristicas && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{equipaje.caracteristicas}</p>}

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

function SubmitBar({ processing, compressing, label, onDownload, canDownload, simple = false }) {
    const busy = processing || compressing;
    const text = processing ? 'Guardando...' : compressing ? 'Cargando fotos...' : label;

    return (
        <div className={simple ? 'mt-5 flex justify-center' : 'mt-5 flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5'}>
            <Button
                type="submit"
                loading={busy}
                loadingText={text}
                className={simple ? 'min-h-12 min-w-[190px] gap-2 px-6' : 'min-h-[56px] w-full min-w-0 gap-2 px-4 text-lg sm:max-w-[320px] sm:px-6'}
            >
                <Briefcase className="h-5 w-5" strokeWidth={2} />
                {label}
            </Button>
            {canDownload && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={onDownload}
                    disabled={busy}
                    className="min-h-[52px] w-full shrink-0 gap-2 px-4 text-base sm:w-auto sm:px-5"
                >
                    <FileText className="h-4 w-4" strokeWidth={1.75} />
                    Descargar ficha de equipaje
                </Button>
            )}
        </div>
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
        tip_maleta: isTc ? 'Maleta de 8 kg' : '',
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
        : `/?tab=datos${hijoParam ? `&hijo=${encodeURIComponent(hijoParam)}` : ''}`;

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
    const submitLabel = isTc ? (hasBags ? 'Registrar otra maleta' : 'Registrar maleta') : 'Guardar equipaje';

    const resetCreateForm = () => {
        reset();
        setCreatePreviews(emptyPhotos());
        setCreateCompressing(emptyCompressing());
        setCreatePhotoError('');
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
            showError('No se pudo usar esa foto', error.message || 'Elija otra imagen e inténtelo de nuevo.');
        } finally {
            setCompressing((prev) => ({ ...prev, [field]: false }));
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!data.tip_maleta) {
            showError('Falta el tipo de maleta', 'Indique si es de mano o grande.');
            scrollToId('create-tipo');
            return;
        }

        if (!isTc && String(data.caracteristicas || '').trim().length < 20) {
            showError('Descripción incompleta', 'Escriba los artículos y detalles para reconocer la maleta (mínimo 20 caracteres).');
            scrollToId('create-caracteristicas');
            return;
        }

        if (!data.hijo_id && !selectedHijo && !hijoParam) {
            showError('Falta elegir al hijo', 'Elija a qué hijo(a) pertenece esta maleta.');
            scrollToId('create-hijo_id');
            return;
        }

        if (isCompressingCreate) {
            showError('Fotos en proceso', 'Espera a que terminen de cargar las fotos.');
            return;
        }

        const requiredPhotos = isTc ? FOTO_SLOTS : FOTO_SLOTS.slice(0, 1);
        const missingPhotos = requiredPhotos.some(({ field }) => !(data[field] instanceof File));
        if (missingPhotos) {
            setCreatePhotoError(isTc ? 'Faltan fotos. Toca los 3 recuadros: frente, lado y cierre.' : 'Agregue una foto clara de la maleta.');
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
                showSuccess('Maleta registrada', 'Ya puede verla en la lista. Si tiene otra, regístrela también.');
                resetCreateForm();
            },
            onError: (serverErrors) => {
                if (serverErrors?.images || serverErrors?.images1 || serverErrors?.images2) {
                    scrollToId('create-fotos');
                }
                showError('No se pudo registrar', 'Revise los datos marcados en rojo e inténtelo de nuevo.');
            },
        });
    };

    const handleEditSubmit = (event) => {
        event.preventDefault();

        if (!isTc && String(editForm.data.caracteristicas || '').trim().length < 20) {
            showError('Descripción incompleta', 'Escriba los artículos y detalles para reconocer la maleta (mínimo 20 caracteres).');
            scrollToId('edit-caracteristicas');
            return;
        }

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
                showError('No se pudo guardar', 'Revise los datos marcados en rojo e inténtelo de nuevo.');
            },
        });
    };

    const handleDelete = async (equipaje) => {
        const result = await showDelete(
            '¿Eliminar esta maleta?',
            `Se quitará la maleta de ${equipaje?.hijo?.nombres || 'su hijo(a)'}. Esta acción no se puede deshacer.`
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
                showError('No se pudo eliminar', 'Inténtelo de nuevo en un momento.');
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
                        Aún no hay maletas. Complete el formulario y aparecerán aquí.
                    </p>
                )}
            </div>
        </section>
    );

    return (
        <AuthenticatedLayout>
            <Head title="Equipaje" />

            <div className="min-h-[calc(100vh-4rem)] bg-rose-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                <div className={isTc ? 'mx-auto max-w-7xl' : 'mx-auto max-w-[760px]'}>
                <Link
                    href={volverHref}
                    className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-brand transition-colors hover:text-brand-dark"
                >
                    <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                    {isTc ? 'Volver' : 'Volver al panel'}
                </Link>

                <div>
                    {!isTc && <p className="text-xs font-bold uppercase tracking-[.12em] text-brand">FORMULARIOS · {studentName || 'Estudiante'}</p>}
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
                        {isTc ? (studentName ? `Maleta de ${studentName}` : 'Registrar maleta') : 'Equipaje'}
                    </h1>
                    <p className="mt-1 text-base leading-relaxed text-gray-700">
                        {isTc ? 'Las fotos ayudan a identificar la maleta si se extravía.' : 'Artículos que llevará al viaje.'}
                    </p>
                </div>

                {hijos.length === 0 ? (
                    <div className="mt-6 rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-gray-100">
                        <p className="text-base text-gray-700">
                            Primero vincule a su hijo(a) desde el inicio. Después podrá registrar su maleta.
                        </p>
                        <Link
                            href="/"
                            className="mt-4 inline-flex min-h-[44px] items-center font-semibold text-brand hover:text-brand-dark"
                        >
                            Ir al inicio
                        </Link>
                    </div>
                ) : (
                    <div className={isTc ? 'mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3' : 'mt-5 space-y-5'}>
                        {isTc && hasBags && (
                            <div className="lg:col-start-3 lg:row-start-1">
                                {bagsBlock}
                            </div>
                        )}

                        <div className={isTc ? (hasBags ? 'lg:col-span-2 lg:col-start-1 lg:row-start-1' : 'lg:col-span-2') : ''}>
                            <form
                                onSubmit={handleSubmit}
                                encType="multipart/form-data"
                                className="rounded-2xl"
                            >
                                {isTc && <p className="mb-5 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-gray-700">
                                    Puede subir hasta tres fotos de la maleta para facilitar su identificación.
                                </p>}

                                {isTc ? <MaletaFields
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
                                    photoError={createPhotoError}
                                /> : <SimpleEquipajeFields
                                    idPrefix="create"
                                    data={data}
                                    setData={setData}
                                    errors={errors}
                                    previews={createPreviews}
                                    compressing={createCompressing}
                                    onImage={(field, file) => handleImageChange(field, file, setData, setCreatePreviews, setCreateCompressing)}
                                    showStudentSelect={!selectedHijo && hijos.length > 1}
                                    hijos={hijos}
                                    photoError={createPhotoError}
                                />}

                                <SubmitBar
                                    processing={processing}
                                    compressing={isCompressingCreate}
                                    label={submitLabel}
                                    onDownload={openPdf}
                                    canDownload={isTc && hasBags}
                                    simple={!isTc}
                                />
                            </form>
                        </div>

                        {isTc && !hasBags && (
                            <div className="hidden lg:block">
                                {bagsBlock}
                            </div>
                        )}
                        {!isTc && hasBags && bagsBlock}
                    </div>
                )}
            </div>
                </div>

            <Modal show={showEditModal} onClose={closeEditModal} maxWidth="2xl">
                <form onSubmit={handleEditSubmit} encType="multipart/form-data" className="p-5 sm:p-6">
                    <h2 className="text-lg font-bold text-gray-900">
                        Editar maleta{selectedEquipaje?.hijo?.nombres ? ` de ${firstName(selectedEquipaje.hijo.nombres)}` : ''}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                        Puede cambiar los datos. Las fotos nuevas reemplazan a las anteriores.
                    </p>

                    <div className="mt-5">
                        {isTc ? <MaletaFields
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
                            photoError={editPhotoError}
                        /> : <SimpleEquipajeFields
                            idPrefix="edit"
                            data={editForm.data}
                            setData={editForm.setData}
                            errors={editForm.errors}
                            previews={editPreviews}
                            existingUrl={selectedEquipaje?.images_url || null}
                            compressing={editCompressing}
                            onImage={(field, file) => handleImageChange(field, file, editForm.setData, setEditPreviews, setEditCompressing)}
                            photoError={editPhotoError}
                        />}
                    </div>

                    <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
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
