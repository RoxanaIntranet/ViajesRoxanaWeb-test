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
import { notifyMissingField } from '@/Pages/PerfilHijo/utils';
import { showDelete, showSuccess, showToast } from '@/utils/swal';
import {
    compressImageToMaxSize,
    readFileAsDataUrl,
    EQUIPAGE_IMAGE_MAX_BYTES,
    EQUIPAGE_IMAGE_MAX_DIMENSION,
} from '@/utils/compressImageToMaxSize';
import { TIPO_CABINA, choicesFromOpciones, etiquetaTipoMaleta, opcionesEquipaje, tipoMaleta } from '@/utils/tipoMaleta';
import {
    ArrowLeft,
    Briefcase,
    Camera,
    Check,
    Trash2,
    Download,
    Clock,
    FileText,
    MapPin,
    Tag,
} from 'lucide-react';

const CARACTERISTICAS_MAX = 500;
const notifyError = (title, message = '') => showToast(title, 'warning', 'top-end', message);

function emptyPhotos() {
    return { images: null, images1: null, images2: null };
}

function emptyCompressing() {
    return { images: false, images1: false, images2: false };
}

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
    tipos = [],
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
                icon={Briefcase}
            >
            <fieldset>
                <legend className="mb-2 text-lg font-semibold text-gray-800">Tipo de maleta</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {tipos.map((tipo) => {
                        const selected = Number(data.tip_maleta) === tipo.value;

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
                description="Opcional"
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
                description="Opcional"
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
                description="Toque para tomar o elegir una foto."
                icon={Camera}
            >
            <div id={`${idPrefix}-fotos`}>
                <div className="mb-4 flex flex-col items-start justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 sm:flex-row">
                    <div>
                        <p className="text-lg font-bold text-gray-900">Las tres fotos son obligatorias</p>
                        <p className="mt-1 text-base leading-relaxed text-gray-700">Frente, lado y cierre o candado.</p>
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
    showStudentSelect = false, hijos = [], photoError, registeredBags = [], editingId = null, receiptUrl = null, fixedType = false, showConfirmation = true, tipos = [],
}) {
    const cameraRef = useRef(null);
    const galleryRef = useRef(null);
    const receiptCameraRef = useRef(null);
    const receiptGalleryRef = useRef(null);
    const availableTypes = opcionesEquipaje(tipos).filter((tipo) => !registeredBags.some((bag) => bag.id !== editingId && Number(bag.tip_maleta) === tipo.value));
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
                {!fixedType && <fieldset id={`${idPrefix}-tipo`} className="mb-5">
                    <legend className="mb-2 font-semibold text-gray-900">¿Qué tipo de maleta registrará? *</legend>
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                        {availableTypes.map((tipo) => {
                            const selected = Number(data.tip_maleta) === tipo.value;
                            return <button key={tipo.value} type="button" aria-pressed={selected} onClick={() => setData('tip_maleta', tipo.value)} className={`min-h-[76px] min-w-0 whitespace-normal rounded-xl border px-2 py-3 text-center text-sm font-semibold leading-snug transition-colors sm:px-4 sm:text-base ${selected ? 'border-brand bg-red-50 text-brand-dark ring-1 ring-brand' : 'border-gray-300 bg-white text-gray-900 hover:border-brand'}`}>
                                <span className="block text-balance">{tipo.title}</span>
                                <span className="mt-1 block text-xs font-normal sm:text-sm">{tipo.hint}</span>
                            </button>;
                        })}
                    </div>
                    {availableTypes.length === 0 && <p className="rounded-xl bg-red-50 p-3 text-sm text-brand-dark">Ya registró su maleta de cabina y su maleta de bodega. No hay más tipos disponibles.</p>}
                    {Number(data.tip_maleta) === TIPO_CABINA && (
                        <p className="mt-2 text-sm text-gray-600">Confirme el peso permitido en su pasaje o con la agencia.</p>
                    )}
                    <FormError message={errors.tip_maleta} className="mt-2" />
                </fieldset>}

                <Field label={`${fixedType ? (Number(data.tip_maleta) === TIPO_CABINA ? 'Descripción de la maleta de cabina' : 'Descripción de la maleta de bodega') : 'Descripción del equipaje'} *`} htmlFor={`${idPrefix}-caracteristicas`} error={errors.caracteristicas}>
                    <p className="mb-2 text-sm leading-snug text-gray-600">Describa el color, tamaño y características distintivas de la maleta.</p>
                    <FormTextarea
                        id={`${idPrefix}-caracteristicas`}
                        value={data.caracteristicas || ''}
                        onChange={(event) => setData('caracteristicas', event.target.value.slice(0, CARACTERISTICAS_MAX))}
                        rows={5}
                        minLength={20}
                        maxLength={CARACTERISTICAS_MAX}
                        required
                        placeholder="Ej.: Maleta azul de cuatro ruedas, con cinta roja en el asa, cierre negro y etiqueta con el nombre."
                        className="min-h-32"
                    />
                </Field>

                <fieldset className="mt-6" id={`${idPrefix}-estado`}>
                    <legend className="font-semibold text-gray-900">Estado actual de la maleta *</legend>
                    <p className="mb-2 mt-3 text-sm text-gray-600">¿Tu maleta presenta daños antes del viaje?</p>
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">{[
                        { value: 'sin_danos', title: 'Sin daños' },
                        { value: 'con_danos', title: 'Con daños / desgaste' },
                    ].map(({ value, title }) => (
                        <label key={value} className={`relative flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 text-center ${data.estado_maleta === value ? 'border-brand bg-red-50 text-brand-dark ring-1 ring-brand' : 'border-gray-300 bg-white'}`}>
                            <span className="flex-1"><strong className="block text-sm text-gray-900">{title}</strong></span>
                            <input type="radio" name={`${idPrefix}-estado`} value={value} checked={data.estado_maleta === value} onChange={() => setData('estado_maleta', value)} required className="text-brand focus:ring-brand" />
                        </label>
                    ))}</div>
                    <FormError message={errors.estado_maleta} />
                </fieldset>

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
            <section className="rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
                <fieldset id={`${idPrefix}-comprobante`}>
                    <legend className="font-semibold text-gray-900">Comprobante de compra</legend>
                    <p className="mt-2 text-sm text-gray-600">¿Tiene boleta, factura o recibo de compra de su maleta?</p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                        {[['si', 'Sí, tengo comprobante'], ['no', 'No tengo comprobante']].map(([value, title]) => <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm ${data.tiene_comprobante === value ? 'border-brand bg-red-50 text-brand-dark ring-1 ring-brand' : 'border-gray-300'}`}>
                            <input type="radio" name={`${idPrefix}-comprobante`} checked={data.tiene_comprobante === value} onChange={() => { setData('tiene_comprobante', value); if (value === 'no') onImage('comprobante', null); }} className="text-brand focus:ring-brand" />{title}
                        </label>)}
                    </div>
                    <p className="mt-2 text-xs text-gray-600">Este documento puede servir como respaldo ante un reclamo.</p>
                    {data.tiene_comprobante === 'si' && <div id={`${idPrefix}-comprobante-foto`} className="mt-4">
                        {(previews.comprobante || receiptUrl) && <img src={previews.comprobante || receiptUrl} alt="Comprobante de compra de la maleta" className="mb-3 h-44 w-full rounded-xl border border-red-100 object-contain" />}
                        <div className="flex flex-wrap justify-center gap-2">
                            <button type="button" onClick={() => receiptGalleryRef.current?.click()} disabled={compressing.comprobante} className="min-h-11 rounded-xl border border-brand px-4 py-2 font-semibold text-brand hover:bg-red-50">Subir imagen</button>
                            <button type="button" onClick={() => receiptCameraRef.current?.click()} disabled={compressing.comprobante} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark"><Camera size={18} />Tomar foto</button>
                        </div>
                        <input ref={receiptGalleryRef} type="file" accept="image/*" className="hidden" onChange={(event) => { onImage('comprobante', event.target.files?.[0] || null); event.target.value = ''; }} />
                        <input ref={receiptCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => { onImage('comprobante', event.target.files?.[0] || null); event.target.value = ''; }} />
                        {compressing.comprobante && <p role="status" className="mt-2 text-sm text-gray-600">Preparando comprobante…</p>}
                        <FormError message={errors.comprobante} />
                    </div>}
                </fieldset>
            </section>
            {showConfirmation && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm leading-relaxed text-gray-800 has-[:checked]:border-brand">
                <input type="checkbox" checked={Boolean(data.conformidad)} onChange={(event) => setData('conformidad', event.target.checked)} required className="mt-1 rounded border-gray-300 text-brand focus:ring-brand" />
                <span>Declaro que la información y las fotos corresponden a la maleta que entregaré. Registrar datos falsos puede impedir su recepción y dificultar cualquier reclamo.</span>
            </label>}
            <FormError message={errors.conformidad} />
        </div>
    );
}

const newBag = (type) => ({ tip_maleta: type, caracteristicas: '', estado_maleta: '', images: null, tiene_comprobante: '', comprobante: null });

function missingBagFields(bag, busy = {}, index = 0) {
    const missing = [];
    if (String(bag.caracteristicas || '').trim().length < 20) missing.push('descripción de al menos 20 caracteres');
    if (!['sin_danos', 'con_danos'].includes(bag.estado_maleta)) missing.push('estado actual');
    if (!(bag.images instanceof File)) missing.push('foto de la maleta');
    if (!['si', 'no'].includes(bag.tiene_comprobante)) missing.push('indicar si tiene comprobante');
    if (bag.tiene_comprobante === 'si' && !(bag.comprobante instanceof File)) missing.push('foto del comprobante');
    if (busy[`${index}-images`] || busy[`${index}-comprobante`]) missing.push('esperar a que termine la carga');
    return missing;
}

function firstMissingBagField(bag, busy = {}, index = 0) {
    const prefix = `maleta-${index}`;

    if (String(bag.caracteristicas || '').trim().length < 20) {
        return {
            id: `${prefix}-caracteristicas`,
            title: 'Descripción incompleta',
            text: 'Describa la maleta con al menos 20 caracteres.',
        };
    }
    if (!['sin_danos', 'con_danos'].includes(bag.estado_maleta)) {
        return {
            id: `${prefix}-estado`,
            title: 'Falta el estado de la maleta',
            text: 'Indique si la maleta tiene daños o desgaste.',
        };
    }
    if (!(bag.images instanceof File)) {
        return {
            id: `${prefix}-fotos`,
            title: 'Falta la foto de la maleta',
            text: 'Tome una foto o elija una imagen de la maleta completa.',
        };
    }
    if (!['si', 'no'].includes(bag.tiene_comprobante)) {
        return {
            id: `${prefix}-comprobante`,
            title: 'Falta una respuesta',
            text: 'Indique si tiene comprobante de compra de la maleta.',
        };
    }
    if (bag.tiene_comprobante === 'si' && !(bag.comprobante instanceof File)) {
        return {
            id: `${prefix}-comprobante-foto`,
            title: 'Falta el comprobante',
            text: 'Suba o tome una foto del comprobante de compra.',
        };
    }
    if (busy[`${index}-images`] || busy[`${index}-comprobante`]) {
        return {
            id: busy[`${index}-comprobante`] ? `${prefix}-comprobante-foto` : `${prefix}-fotos`,
            title: 'La imagen todavía está cargando',
            text: 'Espere un momento antes de guardar el equipaje.',
        };
    }

    return null;
}

function FamilyLuggageRegistration({ hijos, selectedHijo, queryParams }) {
    const form = useForm({ hijo_id: String(selectedHijo?.id || (hijos.length === 1 ? hijos[0].id : '')), maletas: [], conformidad: false });
    const [previews, setPreviews] = useState({});
    const [busy, setBusy] = useState({});
    const [photoErrors, setPhotoErrors] = useState({});
    const [changingChoice, setChangingChoice] = useState(false);
    const student = hijos.find((child) => String(child.id) === String(form.data.hijo_id));
    const registered = student?.equipajes || [];
    const opciones = student ? opcionesEquipaje(student.equipaje_opciones) : [];
    const choices = choicesFromOpciones(opciones).filter(({ types }) => types.every((type) => !registered.some((bag) => Number(bag.tip_maleta) === type)));
    const updateBag = (index, field, value) => form.setData((previous) => ({ ...previous, conformidad: false, maletas: previous.maletas.map((bag, i) => i === index ? { ...bag, [field]: value } : bag) }));
    const upload = async (index, field, file) => {
        const key = `${index}-${field}`;
        setPhotoErrors((previous) => ({ ...previous, [key]: '' }));
        if (!file) {
            updateBag(index, field, null);
            setPreviews((previous) => ({ ...previous, [key]: null }));
            return;
        }
        setBusy((previous) => ({ ...previous, [key]: true }));
        try {
            const optimized = await optimizeEquipajeImage(file);
            const preview = await readFileAsDataUrl(optimized);
            updateBag(index, field, optimized);
            setPreviews((previous) => ({ ...previous, [key]: preview }));
        } catch (error) {
            updateBag(index, field, null);
            setPhotoErrors((previous) => ({ ...previous, [key]: error.message || 'No se pudo cargar la imagen.' }));
        } finally {
            setBusy((previous) => ({ ...previous, [key]: false }));
        }
    };
    const uploading = Object.values(busy).some(Boolean);
    const bagRequirements = form.data.maletas.map((bag, index) => ({ bag, missing: missingBagFields(bag, busy, index) }));
    const pendingBags = bagRequirements.filter(({ missing }) => missing.length > 0).map(({ bag }) => bag);
    const complete = Boolean(student && form.data.maletas.length && form.data.conformidad && !uploading
        && pendingBags.length === 0
        && form.data.maletas.every((bag) => !registered.some((existing) => Number(existing.tip_maleta) === Number(bag.tip_maleta))));

    // Una vez registrada una opción de equipaje, no se ofrecen altas adicionales para el mismo viaje.
    if (registered.length > 0) {
        if (selectedHijo || hijos.length === 1) return null;
        return <Field label="Estudiante" htmlFor="registered-luggage-student">
            <FormSelect id="registered-luggage-student" value={form.data.hijo_id} onChange={(event) => {
                form.setData({ hijo_id: event.target.value, maletas: [], conformidad: false });
                setPreviews({});
                setChangingChoice(false);
            }}>
                {hijos.map((child) => <option key={child.id} value={child.id}>{child.nombres}</option>)}
            </FormSelect>
        </Field>;
    }

    return <form className="space-y-5" noValidate onSubmit={(event) => {
        event.preventDefault();
        if (form.processing) return;

        if (!student) {
            notifyMissingField('family-luggage-student', 'Falta elegir al estudiante', 'Seleccione a qué estudiante pertenece el equipaje.');
            return;
        }

        if (!form.data.maletas.length) {
            notifyMissingField('family-luggage-choice', 'Falta elegir el equipaje', 'Elija si registrará una maleta de cabina, de bodega o ambas.');
            return;
        }

        const firstMissing = form.data.maletas
            .map((bag, index) => firstMissingBagField(bag, busy, index))
            .find(Boolean);

        if (firstMissing) {
            notifyMissingField(firstMissing.id, firstMissing.title, firstMissing.text);
            return;
        }

        if (!form.data.conformidad) {
            notifyMissingField('family-luggage-confirmation', 'Falta confirmar la información', 'Marque la declaración para guardar el equipaje.');
            return;
        }

        if (!complete) return;
        form.post(route('equipaje.store', queryParams), {
            forceFormData: true, preserveScroll: true,
            onSuccess: () => { form.setData((previous) => ({ ...previous, maletas: [], conformidad: false })); setPreviews({}); showSuccess('Equipaje registrado', 'Las maletas se guardaron correctamente.'); },
            onError: (serverErrors) => {
                const firstKey = Object.keys(serverErrors || {})[0] || '';
                const match = firstKey.match(/^maletas\.(\d+)\.(caracteristicas|estado_maleta|images|tiene_comprobante|comprobante)$/);
                const fieldIds = {
                    caracteristicas: 'caracteristicas',
                    estado_maleta: 'estado',
                    images: 'fotos',
                    tiene_comprobante: 'comprobante',
                    comprobante: 'comprobante-foto',
                };
                const id = match
                    ? `maleta-${match[1]}-${fieldIds[match[2]]}`
                    : firstKey === 'hijo_id'
                        ? 'family-luggage-student'
                        : firstKey === 'conformidad'
                            ? 'family-luggage-confirmation'
                            : 'family-luggage-choice';
                notifyMissingField(id, 'Revise los datos del equipaje', serverErrors[firstKey] || 'Complete el campo indicado.');
            },
        });
    }}>
        <section className="rounded-2xl border border-red-100 bg-white p-4 sm:p-6">
            {!selectedHijo && hijos.length > 1 && <Field label="Estudiante" htmlFor="family-luggage-student" error={form.errors.hijo_id}>
                <FormSelect id="family-luggage-student" value={form.data.hijo_id} onChange={(event) => { form.setData({ hijo_id: event.target.value, maletas: [], conformidad: false }); setPreviews({}); }} disabled={uploading || form.processing}>
                    <option value="">Seleccione al estudiante</option>
                    {hijos.map((child) => <option key={child.id} value={child.id}>{child.nombres}</option>)}
                </FormSelect>
            </Field>}
            <fieldset id="family-luggage-choice" className="mt-2" aria-describedby="luggage-choice-help" disabled={!student || uploading || form.processing}>
                <legend className="mb-2 font-semibold text-gray-900">¿Qué equipaje llevará al viaje? *</legend>
                <p id="luggage-choice-help" className="mb-4 text-sm leading-relaxed text-gray-600">{form.data.maletas.length && !changingChoice ? 'Complete los datos de su equipaje a continuación.' : 'Elija una opción. Debajo aparecerán los datos que debe completar para cada maleta.'}</p>
                <div className={`grid gap-3 ${!form.data.maletas.length || changingChoice ? (choices.length >= 3 ? 'sm:grid-cols-3' : choices.length === 2 ? 'sm:grid-cols-2' : '') : ''}`}>{choices.filter(({ types }) => changingChoice || !form.data.maletas.length || form.data.maletas.map((bag) => bag.tip_maleta).join() === types.join()).map(({ title, types }) => {
                    const selected = form.data.maletas.map((bag) => bag.tip_maleta).join() === types.join();
                    return <label key={title} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border px-4 py-4 text-sm font-semibold transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${selected ? 'border-brand bg-red-50 text-brand-dark ring-1 ring-brand' : 'border-gray-300 text-gray-900 hover:border-brand hover:bg-red-50'}`}>
                        <input type="radio" name="luggage-choice" value={types.join(',')} checked={selected} readOnly required className="h-5 w-5 shrink-0 border-gray-400 text-brand focus:ring-brand disabled:cursor-not-allowed" onClick={() => {
                        const restartSelectedOption = changingChoice && selected;
                        setChangingChoice(false);
                        if (selected && !restartSelectedOption) return;
                        if (restartSelectedOption) {
                            form.setData((previous) => ({ ...previous, conformidad: false, maletas: types.map((type) => newBag(type)) }));
                            setPreviews({});
                            setPhotoErrors({});
                            return;
                        }
                        const nextPreviews = {};
                        types.forEach((type, index) => {
                            const oldIndex = form.data.maletas.findIndex((bag) => Number(bag.tip_maleta) === type);
                            ['images', 'comprobante'].forEach((field) => { nextPreviews[`${index}-${field}`] = previews[`${oldIndex}-${field}`]; });
                        });
                        form.setData((previous) => ({ ...previous, conformidad: false, maletas: types.map((type) => previous.maletas.find((bag) => Number(bag.tip_maleta) === type) || newBag(type)) }));
                        setPreviews(nextPreviews); setPhotoErrors({});
                    }} /><span>{title}</span></label>;
                })}</div>
                {form.data.maletas.length > 0 && !changingChoice && <button type="button" onClick={() => setChangingChoice(true)} className="mt-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-brand underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">Cambiar opción</button>}
                {!choices.length && <p className="rounded-xl bg-red-50 p-3 text-sm text-brand-dark">{student ? 'Este viaje no tiene maletas configuradas.' : 'Seleccione al estudiante para ver las maletas de su grupo.'}</p>}
            </fieldset>
            <p role="status" className="mt-3 text-sm text-gray-600">{form.data.maletas.length > 0 ? `Complete ${form.data.maletas.length === 1 ? 'los datos de su maleta' : 'los datos de sus dos maletas'} a continuación.` : ''}</p>
            <FormError message={form.errors.hijo_id || form.errors.maletas} />
        </section>
        {form.data.maletas.map((bag, index) => <div key={bag.tip_maleta} className="space-y-3">
            <h3 className="flex items-center gap-2 text-lg font-bold text-brand-dark"><Briefcase size={22} />{index + 1}. {opciones.find((opcion) => Number(opcion.value) === Number(bag.tip_maleta))?.label || etiquetaTipoMaleta(bag.tip_maleta)}</h3>
            <FormError message={form.errors[`maletas.${index}.tip_maleta`]} />
            <SimpleEquipajeFields idPrefix={`maleta-${index}`} fixedType showConfirmation={false} data={bag}
                setData={(field, value) => updateBag(index, field, value)}
                errors={Object.fromEntries(Object.entries(form.errors).filter(([key]) => key.startsWith(`maletas.${index}.`)).map(([key, value]) => [key.split('.').pop(), value]))}
                previews={{ images: previews[`${index}-images`], comprobante: previews[`${index}-comprobante`] }}
                compressing={{ images: busy[`${index}-images`], comprobante: busy[`${index}-comprobante`] }}
                photoError={photoErrors[`${index}-images`]} onImage={(field, file) => upload(index, field, file)} />
            <FormError message={photoErrors[`${index}-comprobante`]} />
        </div>)}
        {form.data.maletas.length > 0 && <>
            <label id="family-luggage-confirmation" className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm leading-relaxed text-gray-800">
                <input type="checkbox" checked={form.data.conformidad} onChange={(event) => form.setData('conformidad', event.target.checked)} className="mt-1 rounded border-gray-300 text-brand focus:ring-brand" />
                <span>Declaro que la información y las fotos corresponden a las maletas que entregaré. Registrar datos falsos puede impedir su recepción y dificultar cualquier reclamo.</span>
            </label>
            <FormError message={form.errors.conformidad} />
            <SubmitBar label="Guardar y confirmar equipaje" processing={form.processing} compressing={uploading} simple />
        </>}
    </form>;
}

function BagPhoto({ url, title }) {
    const [failed, setFailed] = useState(false);
    return url && !failed
        ? <img src={url} alt={title} onError={() => setFailed(true)} className="mt-3 h-36 w-full max-w-full rounded-xl border border-gray-200 bg-gray-50 object-contain" />
        : <div className="mt-3 flex items-center gap-3 rounded-xl bg-gray-50 px-4 py-4 text-gray-700"><Camera size={24} className="shrink-0" aria-hidden="true" /><p className="text-base">Foto no disponible</p></div>;
}

function BagCard({ equipaje, onEdit, onDelete, deleting, sharedExport = false }) {
    const tipo = tipoMaleta(equipaje.tip_maleta, equipaje.peso_kg);
    const [confirming, setConfirming] = useState(false);
    const confirmed = Boolean(equipaje.resumen_confirmado_at);

    return (
        <article className="min-w-0 w-full rounded-2xl border border-red-100 bg-white p-4 sm:p-5 [overflow-wrap:anywhere]">
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-brand">
                        <Briefcase className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-base font-bold text-gray-950">
                            {tipo?.label || equipaje.tip_maleta || 'Maleta'}
                            {equipaje.hijo?.nombres && ` de ${firstName(equipaje.hijo.nombres) || equipaje.hijo.nombres}`}
                        </h2>
                    </div>
                </div>
                <button type="button" onClick={() => onDelete(equipaje)} disabled={deleting || confirming} aria-label={`Eliminar ${tipo?.title || 'maleta'}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-brand hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"><Trash2 size={21} aria-hidden="true" /></button>
            </div>
            <p role="status" className={`mt-3 text-sm font-semibold ${confirmed ? 'text-green-800' : 'text-gray-600'}`}>{confirmed ? 'Información confirmada' : 'Revise este resumen y confirme los datos.'}</p>

            <BagPhoto key={equipaje.images_url || 'sin-foto'} url={equipaje.images_url} title={`Foto de ${tipo?.title?.toLowerCase() || 'la maleta'}`} />
            <section className="mt-5">
                <h4 className="text-base font-semibold text-gray-900">Descripción</h4>
                <p className="mt-1 whitespace-pre-wrap break-words text-base leading-relaxed text-gray-700 [overflow-wrap:anywhere]">{equipaje.caracteristicas || 'Sin descripción.'}</p>
            </section>

            <dl className="mt-4 divide-y divide-gray-200 rounded-xl bg-gray-50 px-3 text-base">
                <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                    <dt className="text-gray-700">Estado</dt>
                    <dd className="font-semibold text-gray-900">{equipaje.estado_maleta === 'sin_danos' ? 'Sin daños' : equipaje.estado_maleta === 'con_danos' ? 'Con daños / desgaste' : 'Sin indicar'}</dd>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                    <dt className="text-gray-700">Comprobante</dt>
                    <dd className="font-semibold text-gray-900">{equipaje.comprobante_url ? <a href={equipaje.comprobante_url} target="_blank" rel="noopener noreferrer" className="rounded text-brand underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">Ver comprobante<span className="sr-only"> (abre en otra pestaña)</span></a> : 'Sin foto'}</dd>
                </div>
            </dl>

            <ul className="mt-3 space-y-1.5 text-sm text-gray-600">
                {equipaje.color && (
                    <li className="flex items-center gap-2">
                        <span
                            className="h-3 w-3 shrink-0 rounded-full border border-gray-200"
                            style={{ backgroundColor: colorHex(equipaje.color) }}
                            aria-hidden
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
                        {lugarLabel(equipaje.lugar_regis)}
                    </li>
                )}
            </ul>

            {(!confirmed || !sharedExport) && <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                {confirmed ? <>
                    <a href={route('equipaje.export-pdf', { hijo: equipaje.hijo_id, equipaje_id: equipaje.id })} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={18} aria-hidden="true" />Exportar a PDF</a>
                </> : <>
                <Button className="min-h-12 min-w-0 flex-1 !px-4" disabled={deleting} loading={confirming} onClick={() => {
                    router.post(route('equipaje.confirmar', equipaje.id), {}, {
                        preserveScroll: true,
                        onStart: () => setConfirming(true),
                        onFinish: () => setConfirming(false),
                        onError: () => notifyError('No se pudo confirmar', 'Inténtelo nuevamente.'),
                    });
                }}>Confirmar información</Button>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[48px] min-w-0 !px-4"
                    disabled={deleting || confirming}
                    onClick={() => onEdit(equipaje)}
                >
                    Editar
                </Button>
                </>}
            </div>}
        </article>
    );
}

function SubmitBar({ processing, compressing, label, onDownload, canDownload, simple = false, disabled = false }) {
    const busy = processing || compressing;
    const text = processing ? 'Guardando...' : compressing ? 'Cargando fotos...' : label;

    return (
        <div className={simple ? 'mt-5 flex justify-center' : 'mt-5 flex flex-col items-center justify-center gap-3 bg-rose-50 py-4 sm:py-5'}>
            <Button
                type="submit"
                disabled={disabled}
                loading={busy}
                loadingText={text}
                className={simple ? 'min-h-12 min-w-[190px] gap-2 px-6' : 'min-h-[56px] w-full min-w-0 gap-2 px-4 text-lg sm:max-w-[320px] sm:px-6'}
            >
                <Check className="h-5 w-5" strokeWidth={2} />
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
        tiene_comprobante: 'no',
        comprobante: null,
        estado_maleta: '',
        conformidad: false,
        tip_maleta: isTc ? TIPO_CABINA : '',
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
        tiene_comprobante: 'no',
        comprobante: null,
        estado_maleta: '',
        conformidad: false,
        _method: 'PUT',
        tip_maleta: TIPO_CABINA,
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
    const opcionesActivas = opcionesEquipaje(locationHijo?.equipaje_opciones);

    // Si el grupo no ofrece el tipo que quedó seleccionado, se usa el primero disponible.
    useEffect(() => {
        if (!isTc || opcionesActivas.length === 0) {
            return;
        }
        if (!opcionesActivas.some((opcion) => Number(opcion.value) === Number(data.tip_maleta))) {
            setData('tip_maleta', opcionesActivas[0].value);
        }
    }, [isTc, locationHijo?.id, opcionesActivas.map((opcion) => opcion.value).join()]);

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
    const submitLabel = isTc ? (hasBags ? 'Registrar otra maleta' : 'Registrar maleta') : 'Guardar y confirmar maleta';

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
            tiene_comprobante: equipaje.tiene_comprobante ? 'si' : 'no',
            comprobante: null,
            estado_maleta: equipaje.estado_maleta || '',
            conformidad: false,
            _method: 'PUT',
            tip_maleta: equipaje.tip_maleta || TIPO_CABINA,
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
            notifyError('No se pudo usar esa foto', error.message || 'Elija otra imagen e inténtelo de nuevo.');
        } finally {
            setCompressing((prev) => ({ ...prev, [field]: false }));
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!data.tip_maleta) {
            notifyError('Falta el tipo de maleta', 'Indique si es de mano o grande.');
            scrollToId('create-tipo');
            return;
        }

        if (!isTc && String(data.caracteristicas || '').trim().length < 20) {
            notifyError('Descripción incompleta', 'Describa las características de la maleta para reconocerla (mínimo 20 caracteres).');
            scrollToId('create-caracteristicas');
            return;
        }

        if (!data.hijo_id && !selectedHijo && !hijoParam) {
            notifyError('Falta elegir al hijo', 'Elija a qué hijo(a) pertenece esta maleta.');
            scrollToId('create-hijo_id');
            return;
        }

        if (isCompressingCreate) {
            notifyError('Fotos en proceso', 'Espera a que terminen de cargar las fotos.');
            return;
        }

        const requiredPhotos = isTc ? FOTO_SLOTS : FOTO_SLOTS.slice(0, 1);
        const missingPhotos = requiredPhotos.some(({ field }) => !(data[field] instanceof File));
        if (missingPhotos) {
            notifyError('Falta la foto de la maleta', isTc ? 'Agregue las fotos de frente, lado y cierre.' : 'Tome una foto o elija una imagen.');
            scrollToId('create-fotos');
            return;
        }

        const oversized = FOTO_SLOTS.some(({ field }) => data[field]?.size > EQUIPAGE_IMAGE_MAX_BYTES);
        if (oversized) {
            notifyError('Revise la foto', 'Elija la imagen nuevamente.');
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
                notifyError('Revise los datos', Object.values(serverErrors)[0] || 'Complete los campos pendientes.');
            },
        });
    };

    const handleEditSubmit = (event) => {
        event.preventDefault();

        if (!editForm.data.tip_maleta) {
            notifyError('Falta el tipo de maleta', 'Elija maleta de mano o grande.');
            return;
        }

        if (!isTc && !editForm.data.images && !selectedEquipaje?.images_url) {
            notifyError('Falta la foto de la maleta', 'Tome una foto o elija una imagen.');
            return;
        }

        if (!isTc && String(editForm.data.caracteristicas || '').trim().length < 20) {
            notifyError('Descripción incompleta', 'Describa las características de la maleta para reconocerla (mínimo 20 caracteres).');
            scrollToId('edit-caracteristicas');
            return;
        }

        if (isCompressingEdit) {
            notifyError('Fotos en proceso', 'Espera a que terminen de cargar las fotos.');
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
            onError: (serverErrors) => {
                notifyError('Revise los datos', Object.values(serverErrors)[0] || 'Complete los campos pendientes.');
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
                notifyError('No se pudo eliminar', 'Inténtelo de nuevo en un momento.');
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
        <section className="min-w-0" aria-label="Maletas registradas">
            <div>
                {hasBags ? (
                    <div className="grid min-w-0 grid-cols-1 gap-3">
                        {sidebarEquipajes.map((equipaje) => (
                            <BagCard
                                key={equipaje.id}
                                equipaje={equipaje}
                                sharedExport={Boolean(locationHijo && sidebarEquipajes.length > 1)}
                                deleting={deletingEquipaje === equipaje.id}
                                onEdit={openEditModal}
                                onDelete={handleDelete}
                            />
                        ))}
                        {locationHijo && sidebarEquipajes.length > 1 && <div className="pt-2">
                            {sidebarEquipajes.every((bag) => bag.resumen_confirmado_at) ? <a href={route('equipaje.export-pdf', { hijo: locationHijo.id, resumen: 1 })} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-base font-semibold text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Download size={20} aria-hidden="true" />Exportar ambas maletas a PDF</a> : <>
                                <p className="mb-3 text-center text-sm text-gray-700">Confirme la información de ambas maletas para exportar.</p>
                                <Button fullWidth disabled className="min-h-12 gap-2"><Download size={20} aria-hidden="true" />Exportar ambas maletas a PDF</Button>
                            </>}
                        </div>}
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
                <div className="flex items-end justify-between gap-4">
                    <div className="min-w-0">
                        {!isTc && <p className="text-xs font-bold uppercase tracking-[.12em] text-brand">FORMULARIO · {studentName || 'Estudiante'}</p>}
                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
                            {isTc ? (studentName ? `Maleta de ${studentName}` : 'Registrar maleta') : 'Equipaje'}
                        </h1>
                    </div>
                    <Link
                        href={volverHref}
                        replace
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-base font-semibold text-brand transition-colors hover:text-brand-dark"
                    >
                        <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
                        {isTc ? 'Volver' : <><span className="hidden sm:inline">Volver al inicio</span><span className="sm:hidden">Volver</span></>}
                    </Link>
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
                            {!isTc ? <FamilyLuggageRegistration hijos={hijos} selectedHijo={selectedHijo} queryParams={queryParams} /> : <form
                                onSubmit={handleSubmit}
                                noValidate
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
                                    tipos={opcionesEquipaje(locationHijo?.equipaje_opciones)}
                                /> : <SimpleEquipajeFields
                                    idPrefix="create"
                                    registeredBags={locationHijo?.equipajes || []}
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
                                    disabled={!isTc && (!data.estado_maleta || !data.conformidad || !opcionesEquipaje(locationHijo?.equipaje_opciones).some((tipo) => !(locationHijo?.equipajes || []).some((bag) => Number(bag.tip_maleta) === tipo.value)))}
                                />
                            </form>}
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
                <form onSubmit={handleEditSubmit} noValidate encType="multipart/form-data" className="p-5 sm:p-6">
                    <h2 className="text-lg font-bold text-gray-900">
                        Editar maleta{selectedEquipaje?.hijo?.nombres ? ` de ${firstName(selectedEquipaje.hijo.nombres)}` : ''}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                        Las fotos nuevas reemplazan a las anteriores.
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
                            tipos={opcionesEquipaje(hijos.find((hijo) => String(hijo.id) === String(selectedEquipaje?.hijo_id || selectedEquipaje?.hijo?.id))?.equipaje_opciones)}
                        /> : <SimpleEquipajeFields
                            idPrefix="edit"
                            tipos={opcionesEquipaje(hijos.find((hijo) => String(hijo.id) === String(selectedEquipaje?.hijo_id || selectedEquipaje?.hijo?.id))?.equipaje_opciones)}
                            registeredBags={selectedEquipaje?.hijo?.equipajes || []}
                            editingId={selectedEquipaje?.id}
                            receiptUrl={selectedEquipaje?.comprobante_url}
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
                            disabled={!isTc && (!editForm.data.estado_maleta || !editForm.data.conformidad)}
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
