import React, { useEffect, useRef, useState } from 'react';
import InputError from '@/Components/InputError';
import TextInput from '@/Components/TextInput';

function pulseraTokenCorto(token) {
  if (!token) return '';
  return token.slice(-8);
}

export function pulseraDisplayLabel(pulsera) {
  if (!pulsera) return '';
  const corto = pulseraTokenCorto(pulsera.token);
  return corto ? `${pulsera.nombre} · ${corto}` : pulsera.nombre;
}

function pulseraMatches(pulsera, term) {
  return [pulsera.nombre, pulsera.token, pulseraTokenCorto(pulsera.token)]
    .filter(Boolean)
    .some((value) => value.toLowerCase().includes(term));
}

export default function PulseraTypeahead({
  pulseras = [],
  value,
  onChange,
  error = null,
  id,
  placeholder = 'Buscar pulsera por nombre o token...',
  emptyOptionLabel = 'Asignar después',
  allowEmpty = true,
  inputClassName = 'mt-1 block w-full',
}) {
  const containerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedPulsera = pulseras.find((pulsera) => String(pulsera.id) === String(value));
  const selectedLabel = pulseraDisplayLabel(selectedPulsera);

  useEffect(() => {
    if (selectedPulsera) {
      setQuery(selectedLabel);
      return;
    }

    if (!value) {
      setQuery('');
    }
  }, [selectedPulsera, selectedLabel, value]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        setQuery(selectedPulsera ? selectedLabel : '');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedPulsera, selectedLabel]);

  // Si el input muestra la pulsera ya elegida, no filtrar: al reabrir hay que ver el resto del inventario.
  const term = query.trim().toLowerCase();
  const filterTerm = selectedPulsera && query === selectedLabel ? '' : term;

  const filteredPulseras = pulseras
    .filter((pulsera) => !filterTerm || pulseraMatches(pulsera, filterTerm))
    .slice(0, 20);

  const handleSelect = (pulsera) => {
    onChange(pulsera);
    setQuery(pulsera ? pulseraDisplayLabel(pulsera) : '');
    setOpen(false);
  };

  const handleInputChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);
    setOpen(true);

    if (selectedPulsera && nextQuery !== selectedLabel) {
      onChange(null);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setQuery(selectedPulsera ? selectedLabel : '');
      return;
    }

    // Evita que Enter envíe el formulario de Asignar alumnos sin haber elegido pulsera.
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (filteredPulseras.length === 1) {
        handleSelect(filteredPulseras[0]);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <TextInput
        id={id}
        type="text"
        value={query}
        onChange={handleInputChange}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={inputClassName}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
      />

      {open && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
          {allowEmpty && (
            <button
              type="button"
              onClick={() => handleSelect(null)}
              className="w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50"
            >
              <p className="text-sm text-gray-600">{emptyOptionLabel}</p>
            </button>
          )}

          {filteredPulseras.length > 0 ? (
            filteredPulseras.map((pulsera) => (
              <button
                key={pulsera.id}
                type="button"
                onClick={() => handleSelect(pulsera)}
                className={`w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50 last:border-b-0 ${
                  String(pulsera.id) === String(value) ? 'bg-red-50' : ''
                }`}
              >
                <p className="truncate text-sm font-medium text-gray-900">{pulsera.nombre}</p>
                <p className="truncate font-mono text-xs text-gray-500">{pulsera.token}</p>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-sm text-gray-500">No se encontraron pulseras disponibles</p>
          )}
        </div>
      )}

      <InputError message={error} className="mt-1" />
    </div>
  );
}
