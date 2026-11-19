import React, { useEffect, useMemo, useRef, useState } from 'react';
import TextInput from '@/Components/TextInput';
import { etiquetaTipoMaleta, tipoMaleta } from '@/utils/tipoMaleta';

function buildEquipajeLabel(equipaje) {
  const partes = [etiquetaTipoMaleta(equipaje.tip_maleta, equipaje.peso_kg)];

  if (equipaje.num_etiqueta) {
    partes.push(`Etiqueta ${equipaje.num_etiqueta}`);
  }

  if (equipaje.hijo?.nombres) {
    partes.push(equipaje.hijo.nombres);
  }

  return partes.filter(Boolean).join(' - ');
}

export default function EquipajeTypeahead({
  equipajes = [],
  value,
  onChange,
  error = null,
  placeholder = 'Buscar maleta por etiqueta, tipo o participante...',
}) {
  const containerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedEquipaje = useMemo(
    () => equipajes.find((equipaje) => String(equipaje.id) === String(value)),
    [equipajes, value]
  );

  useEffect(() => {
    if (selectedEquipaje) {
      setQuery(buildEquipajeLabel(selectedEquipaje));
    }
  }, [selectedEquipaje]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        if (selectedEquipaje) {
          setQuery(buildEquipajeLabel(selectedEquipaje));
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedEquipaje]);

  const filteredEquipajes = equipajes
    .filter((equipaje) => {
      const term = query.trim().toLowerCase();
      if (!term) return true;

      const tipo = tipoMaleta(equipaje.tip_maleta, equipaje.peso_kg);

      return [
        tipo?.label,
        tipo?.title,
        tipo?.hint,
        equipaje.num_etiqueta,
        equipaje.color,
        equipaje.marca,
        equipaje.hijo?.nombres,
        equipaje.hijo?.user?.name,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term));
    })
    .slice(0, 12);

  const handleSelect = (equipaje) => {
    onChange(equipaje);
    setQuery(buildEquipajeLabel(equipaje));
    setOpen(false);
  };

  const handleInputChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);
    setOpen(true);

    if (selectedEquipaje && nextQuery !== buildEquipajeLabel(selectedEquipaje)) {
      onChange(null);
    }
  };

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
          {filteredEquipajes.length > 0 ? (
            filteredEquipajes.map((equipaje) => (
              <button
                key={equipaje.id}
                type="button"
                onClick={() => handleSelect(equipaje)}
                className="w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50 last:border-b-0"
              >
                <p className="text-sm font-medium text-gray-900">
                  {buildEquipajeLabel(equipaje)}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {[
                    equipaje.color && `Color: ${equipaje.color}`,
                    equipaje.marca && `Marca: ${equipaje.marca}`,
                    equipaje.hijo?.user?.name && `Apoderado: ${equipaje.hijo.user.name}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Sin detalles adicionales'}
                </p>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-sm text-gray-500">No se encontraron maletas</p>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
