import React, { useState } from 'react';
import axios from 'axios';
import {
    ArrowRight,
    Briefcase,
    Calendar,
    GraduationCap,
    IdCard,
    Link2,
    ShieldCheck,
    Smile,
    Star,
    User,
    Users,
    X,
} from 'lucide-react';
import Modal from '@/Components/Modal';
import { Button, FormError, Input, Label, Select } from '@/Components/ui';
import { showSuccess, showToast } from '@/utils/swal';

const initialData = {
    doc_tipo: 'DNI',
    doc_numero: '',
    fecha_nacimiento: '',
};

const LINK_TOAST = {
    found: {
        type: 'success',
        title: 'Datos encontrados',
        text: 'Revise la información del menor antes de confirmar.',
    },
    not_found: {
        type: 'error',
        title: 'No se encontró al Estudiante',
        text: 'Verifique el documento y la fecha de nacimiento. Si el alumno no está en la lista, escriba a soporte.',
    },
    ambiguous: {
        type: 'error',
        title: 'No se pudo completar la vinculación',
        text: 'Comunícate con soporte para revisar que los datos existan en el sistema.',
    },
    already_linked: {
        type: 'warning',
        title: 'Estudiante ya vinculado',
        text: 'Este número de documento ya está asociado a una cuenta.',
    },
    session: {
        type: 'error',
        title: 'No se pudo completar la búsqueda',
        text: 'Recargue la página e inténtelo de nuevo.',
    },
};

function toastForLinkError(error) {
    if (error.status === 419) {
        return LINK_TOAST.session;
    }
    if (error.code === 'already_linked' || error.status === 409) {
        return LINK_TOAST.already_linked;
    }
    if (error.code === 'ambiguous') {
        return LINK_TOAST.ambiguous;
    }

    return LINK_TOAST.not_found;
}

const GENERO_LABEL = {
    masculino: 'Masculino',
    femenino: 'Femenino',
    otro: 'Otro',
};

const DOC_HELP = {
    DNI: 'Ingrese el número de DNI del menor de edad.',
    carnet_extranjeria: 'Ingrese el número de carnet de extranjería del menor.',
    pasaporte: 'Ingrese el número de pasaporte del menor.',
};

const DOCUMENT_MAX_LENGTH = {
    DNI: 8,
    carnet_extranjeria: 20,
    pasaporte: 12,
};

function maskDocument(value) {
    const document = String(value || '').trim();
    if (!document) return '—';
    if (document.length <= 4) return document;
    return `•••• ${document.slice(-4)}`;
}

function formatBirthDate(value) {
    const [year, month, day] = String(value || '').split('-');
    return year && month && day ? `${day}/${month}/${year}` : '—';
}

const DOC_PLACEHOLDER = {
    DNI: 'Ej. 12345678',
    carnet_extranjeria: 'Ej. 001578234',
    pasaporte: 'Ej. AB1234567',
};

const isNumericDocumentType = (tipoDoc) =>
    tipoDoc === 'DNI' || tipoDoc === 'carnet_extranjeria';

function sanitizeDocument(raw, tipoDoc) {
    const maxLength = DOCUMENT_MAX_LENGTH[tipoDoc] ?? 20;
    const cleaned = isNumericDocumentType(tipoDoc)
        ? String(raw).replace(/\D/g, '')
        : String(raw)
              .replace(/[^A-Za-z0-9]/g, '')
              .toUpperCase();

    return cleaned.slice(0, maxLength);
}

function DetailRow({ icon: Icon, label, value, isLast = false }) {
    return (
        <div
            className={`flex items-center gap-4 px-5 py-3.5 ${isLast ? '' : 'border-b border-gray-100'}`}
        >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#fff1f2]">
                <Icon className="h-4 w-4 text-brand" strokeWidth={2} />
            </div>
            <dt className="w-32 shrink-0 text-xs font-medium uppercase tracking-wide text-gray-400">
                {label}
            </dt>
            <dd className="font-semibold text-gray-900">{value || '—'}</dd>
        </div>
    );
}

export default function ModalCreateHijo({
    show = false,
    onClose = () => {},
    onHijoCreated = () => {},
}) {
    const today = new Date().toISOString().split('T')[0];
    const [data, setData] = useState(initialData);
    const [step, setStep] = useState('search');
    const [participante, setParticipante] = useState(null);
    const [errors, setErrors] = useState({});
    const [searchError, setSearchError] = useState('');
    const [processing, setProcessing] = useState(false);

    // Axios lee la cookie XSRF-TOKEN (se actualiza al login). El <meta csrf-token>
    // queda desfasado en navegaciones Inertia y Laravel lo prioriza → 419.
    const requestJson = async (url, payload) => {
        try {
            const { data: result } = await axios.post(url, payload);
            return result;
        } catch (error) {
            const result = error.response?.data || {};
            const requestError = new Error(result.message || 'No se pudo procesar la solicitud.');
            requestError.errors = result.errors;
            requestError.code = result.code;
            requestError.status = error.response?.status;
            throw requestError;
        }
    };

    const handleSearch = async (event) => {
        event.preventDefault();
        const docNumero = data.doc_numero.trim();
        const localErrors = {};

        if (!docNumero) localErrors.doc_numero = 'Ingrese el número de documento.';

        if (Object.keys(localErrors).length > 0) {
            setErrors(localErrors);
            return;
        }

        setProcessing(true);
        setErrors({});
        setSearchError('');

        try {
            const result = await requestJson(route('hijos.buscar-preinscripcion'), {
                ...data,
                doc_numero: docNumero,
            });
            setData((current) => ({ ...current, doc_numero: docNumero }));
            setParticipante(result.participante);
            setStep('confirm');
            showToast(LINK_TOAST.found.title, LINK_TOAST.found.type, 'top-end', LINK_TOAST.found.text);
        } catch (error) {
            setErrors(error.errors || {});
            setSearchError('');
            const toast = toastForLinkError(error);
            showToast(toast.title, toast.type, 'top-end', toast.text);
        } finally {
            setProcessing(false);
        }
    };

    const handleLink = async () => {
        if (!participante) return;

        setProcessing(true);
        setErrors({});

        try {
            const result = await requestJson(route('hijos.vincular-preinscripcion'), {
                participante_id: participante.id,
                ...data,
            });
            showSuccess('Estudiante vinculado con éxito', 'El estudiante ha sido asociado correctamente a su cuenta.');
            onHijoCreated(result.hijo);
            handleClose();
        } catch (error) {
            setErrors(error.errors || {});
            const toast = toastForLinkError(error);
            showToast(toast.title, toast.type, 'top-end', toast.text);
        } finally {
            setProcessing(false);
        }
    };

    const handleBack = () => {
        setParticipante(null);
        setErrors({});
        setSearchError('');
        setStep('search');
    };

    const handleClose = () => {
        setData(initialData);
        setStep('search');
        setParticipante(null);
        setErrors({});
        setSearchError('');
        onClose();
    };

    const viajeAsignado =
        [participante?.viaje, participante?.destino].filter(Boolean).join(' · ') || '—';

    const studentRows = [
        { icon: User, label: 'Nombre', value: participante?.nombres },
        { icon: IdCard, label: 'Documento', value: `${data.doc_tipo} ${maskDocument(data.doc_numero)}` },
        { icon: Calendar, label: 'Fecha de nacimiento', value: formatBirthDate(data.fecha_nacimiento) },
        { icon: User, label: 'Género', value: GENERO_LABEL[participante?.genero] },
        { icon: GraduationCap, label: 'Colegio', value: participante?.grupo },
        { icon: Star, label: 'Grado', value: participante?.grado },
        { icon: Users, label: 'Sección', value: participante?.seccion },
        { icon: Briefcase, label: 'Viaje asignado', value: viajeAsignado },
    ];

    return (
        <Modal show={show} onClose={handleClose} maxWidth="2xl">
            <div className="flex flex-col">
                <div className="px-6 pt-6 pb-2 sm:px-8">
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff1f2]">
                                <Link2 className="h-5 w-5 text-brand" strokeWidth={2} />
                            </div>
                            <h2 className="text-xl font-bold text-gray-900">
                            {step === 'search'
                            ? 'Vinculación de estudiante'
                            : 'Confirme los datos del estudiante'}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={handleClose}
                            className="rounded-lg bg-gray-100 p-1.5 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-700"
                            aria-label="Cerrar"
                        >
                            <X className="h-4 w-4" strokeWidth={2} />
                        </button>
                    </div>
                    <p className="mt-3 text-sm text-gray-500">
                        {step === 'search'
                            ? 'Ingrese el documento y la fecha de nacimiento del menor. Si el colegio no cargó la fecha, se guardará la que indique.'
                            : 'Verifique que la información corresponda al estudiante que desea vincular a su cuenta.'}
                    </p>
                </div>

                {step === 'search' ? (
                    <form onSubmit={handleSearch}>
                        <div className="space-y-5 px-6 py-5 sm:px-8">
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="doc_tipo" required>
                                        Tipo de documento
                                    </Label>
                                    <Select
                                        id="doc_tipo"
                                        name="doc_tipo"
                                        value={data.doc_tipo}
                                        onChange={(event) => {
                                            const docTipo = event.target.value;
                                            setData((current) => ({
                                                ...current,
                                                doc_tipo: docTipo,
                                                doc_numero: sanitizeDocument(
                                                    current.doc_numero,
                                                    docTipo,
                                                ),
                                            }));
                                        }}
                                        leftIcon={<IdCard className="h-4 w-4" />}
                                    >
                                        <option value="DNI">DNI</option>
                                        <option value="carnet_extranjeria">Carnet de Extranjería</option>
                                        <option value="pasaporte">Pasaporte</option>
                                    </Select>
                                    <FormError message={errors.doc_tipo} />
                                </div>

                                <div>
                                    <Label htmlFor="doc_numero" required>
                                        Número de documento
                                    </Label>
                                    <Input
                                        id="doc_numero"
                                        name="doc_numero"
                                        value={data.doc_numero}
                                        maxLength={
                                            DOCUMENT_MAX_LENGTH[data.doc_tipo] ?? 20
                                        }
                                        inputMode={
                                            isNumericDocumentType(data.doc_tipo)
                                                ? 'numeric'
                                                : 'text'
                                        }
                                        onChange={(event) =>
                                            setData({
                                                ...data,
                                                doc_numero: sanitizeDocument(
                                                    event.target.value,
                                                    data.doc_tipo,
                                                ),
                                            })
                                        }
                                        placeholder={
                                            DOC_PLACEHOLDER[data.doc_tipo] ||
                                            DOC_PLACEHOLDER.DNI
                                        }
                                        leftIcon={<User className="h-4 w-4" />}
                                        required
                                    />
                                    <p className="mt-1.5 text-xs text-gray-400">
                                        {DOC_HELP[data.doc_tipo] || DOC_HELP.DNI}
                                    </p>
                                    <FormError message={errors.doc_numero} />
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="fecha_nacimiento">
                                    Fecha de nacimiento*
                                </Label>
                                <Input
                                    id="fecha_nacimiento"
                                    name="fecha_nacimiento"
                                    type="date"
                                    value={data.fecha_nacimiento}
                                    onChange={(event) =>
                                        setData({ ...data, fecha_nacimiento: event.target.value })
                                    }
                                    max={today}
                                    leftIcon={<Calendar className="h-4 w-4" />}
                                    required
                                />
                                
                                <FormError message={errors.fecha_nacimiento} />
                            </div>

                            {searchError && (
                                <p className="text-sm font-medium text-red-600" role="alert">
                                    {searchError}
                                </p>
                            )}
                        </div>

                        <div className="flex flex-col gap-4 bg-[#fff1f2] px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                            <div className="flex items-start gap-2">
                                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
                                <div>
                                    <p className="text-sm font-semibold text-gray-900">
                                        Su información está segura
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        Estos datos son utilizados únicamente para la vinculación y
                                        protección.
                                    </p>
                                </div>
                            </div>
                            <Button
                                type="submit"
                                
                                loading={processing}
                                loadingText="Buscando..."
                                className="shrink-0 gap-2"
                            >
                                Continuar
                                <ArrowRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </form>
                ) : (
                    <>
                        <div className="px-6 py-5 sm:px-8">
                            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
                                <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
                                    <Smile className="h-6 w-6 text-brand" strokeWidth={2} />
                                    <h3 className="font-bold text-gray-900">Datos del estudiante</h3>
                                </div>
                                <dl>
                                    {studentRows.map((row, index) => (
                                        <DetailRow
                                            key={row.label}
                                            icon={row.icon}
                                            label={row.label}
                                            value={row.value}
                                            isLast={index === studentRows.length - 1}
                                        />
                                    ))}
                                </dl>
                            </div>
                            <FormError
                                message={errors.participante_id || errors.doc_numero}
                                className="mt-4"
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4 bg-[#fff1f2] px-6 py-4 sm:px-8">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleBack}
                                disabled={processing}
                            >
                                Volver
                            </Button>
                            <Button
                                type="button"
                    
                                onClick={handleLink}
                                loading={processing}
                                loadingText="Vinculando..."
                                className="gap-2"
                            >
                                <Link2 className="h-4 w-4" />
                                Confirmar vinculación
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
}
