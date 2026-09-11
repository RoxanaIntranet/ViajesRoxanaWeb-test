import React, { useEffect, useRef, useState } from 'react';
import TextInput from '@/Components/TextInput';

function getInscripciones(hijo, excludeInscripcionId) {
    let inscripciones = hijo.inscripciones || [];
    if (excludeInscripcionId) {
        inscripciones = inscripciones.filter(
            (inscripcion) => String(inscripcion.id) !== String(excludeInscripcionId)
        );
    }
    return inscripciones;
}

function getEstadoInscripcion(hijo, excludeInscripcionId, paqueteId = null) {
    const inscripciones = getInscripciones(hijo, excludeInscripcionId);

    if (inscripciones.length === 0) {
        return { inscrito: false, paquetes: [], enPaqueteSeleccionado: false };
    }

    const paquetes = inscripciones
        .map((inscripcion) => inscripcion.paquete?.nombre)
        .filter(Boolean);

    const enPaqueteSeleccionado = paqueteId
        ? inscripciones.some((inscripcion) => String(inscripcion.paquete_id) === String(paqueteId))
        : false;

    return { inscrito: true, paquetes, enPaqueteSeleccionado };
}

function EstadoBadge({ estado, compact = false }) {
    if (!estado.inscrito) {
        return (
            <span className={`inline-flex items-center rounded-full bg-gray-100 text-gray-600 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'} font-medium`}>
                No inscrito
            </span>
        );
    }

    if (estado.enPaqueteSeleccionado) {
        return (
            <span className={`inline-flex items-center rounded-full bg-red-100 text-red-700 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'} font-medium`}>
                Inscrito en este paquete
            </span>
        );
    }

    return (
        <span className={`inline-flex items-center rounded-full bg-amber-100 text-amber-800 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'} font-medium`}>
            Inscrito
        </span>
    );
}

export default function HijoTypeahead({
    hijos = [],
    value,
    onChange,
    selectedPaqueteId = '',
    excludeInscripcionId = null,
    error = null,
    placeholder = 'Buscar hijo por nombre o documento...',
    showInscripcionEstado = true,
}) {
    const containerRef = useRef(null);
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);

    const selectedHijo = hijos.find((hijo) => String(hijo.id) === String(value));

    useEffect(() => {
        if (selectedHijo) {
            setQuery(selectedHijo.nombres);
        }
    }, [selectedHijo?.id, selectedHijo?.nombres]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
                if (selectedHijo) {
                    setQuery(selectedHijo.nombres);
                }
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [selectedHijo]);

    const filteredHijos = hijos
        .filter((hijo) => {
            const term = query.trim().toLowerCase();
            if (!term) return true;

            return (
                hijo.nombres?.toLowerCase().includes(term) ||
                hijo.doc_numero?.toLowerCase().includes(term) ||
                hijo.user?.name?.toLowerCase().includes(term)
            );
        })
        .slice(0, 12);

    const handleSelect = (hijo) => {
        onChange(hijo);
        setQuery(hijo.nombres);
        setOpen(false);
    };

    const handleInputChange = (event) => {
        const nextQuery = event.target.value;
        setQuery(nextQuery);
        setOpen(true);

        if (selectedHijo && nextQuery !== selectedHijo.nombres) {
            onChange(null);
        }
    };

    const selectedEstado = selectedHijo
        ? getEstadoInscripcion(selectedHijo, excludeInscripcionId, selectedPaqueteId)
        : null;

    return (
        <div ref={containerRef} className="relative">
            <TextInput
                type="text"
                value={query}
                onChange={handleInputChange}
                onFocus={() => setOpen(true)}
                placeholder={placeholder}
                className="mt-1 block w-full"
                autoComplete="off"
            />

            {open && (
                <div className="absolute z-20 mt-1 w-full max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
                    {filteredHijos.length > 0 ? (
                        filteredHijos.map((hijo) => {
                            const estado = getEstadoInscripcion(hijo, excludeInscripcionId, selectedPaqueteId);

                            return (
                                <button
                                    key={hijo.id}
                                    type="button"
                                    onClick={() => handleSelect(hijo)}
                                    className="w-full px-3 py-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-gray-900 truncate">{hijo.nombres}</p>
                                            {hijo.user?.name && (
                                                <p className="text-xs text-gray-500 truncate">Apoderado: {hijo.user.name}</p>
                                            )}
                                            {showInscripcionEstado && estado.inscrito && estado.paquetes.length > 0 && (
                                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                                    {estado.paquetes.join(', ')}
                                                </p>
                                            )}
                                        </div>
                                        {showInscripcionEstado && <EstadoBadge estado={estado} compact />}
                                    </div>
                                </button>
                            );
                        })
                    ) : (
                        <p className="px-3 py-2 text-sm text-gray-500">No se encontraron hijos</p>
                    )}
                </div>
            )}

            {showInscripcionEstado && selectedHijo && selectedEstado && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <EstadoBadge estado={selectedEstado} />
                    {selectedEstado.inscrito && selectedEstado.paquetes.length > 0 && !selectedEstado.enPaqueteSeleccionado && (
                        <span className="text-xs text-gray-500">
                            Paquete(s): {selectedEstado.paquetes.join(', ')}
                        </span>
                    )}
                </div>
            )}

            {(error || (showInscripcionEstado && selectedEstado?.enPaqueteSeleccionado)) && (
                <p className="mt-2 text-sm text-red-600">
                    {error || 'Este hijo ya se encuentra inscrito en el paquete seleccionado.'}
                </p>
            )}
        </div>
    );
}

export function hijoYaInscritoEnPaquete(hijo, paqueteId, excludeInscripcionId = null) {
    if (!hijo || !paqueteId) return false;
    return getEstadoInscripcion(hijo, excludeInscripcionId, paqueteId).enPaqueteSeleccionado;
}
