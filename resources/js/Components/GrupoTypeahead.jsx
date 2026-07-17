import React, { useEffect, useRef, useState } from 'react';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';

function estadoGrupoLabel(grupo) {
  return grupo?.activo ? 'Activo' : 'Inactivo';
}

export default function GrupoTypeahead({
  grupos = [],
  value,
  onChange,
  error = null,
  placeholder = 'Buscar grupo por nombre o codigo...',
}) {
  const containerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedGrupo = grupos.find((grupo) => String(grupo.id) === String(value));

  useEffect(() => {
    if (selectedGrupo) {
      setQuery(selectedGrupo.codigo ? `${selectedGrupo.nombre} (${selectedGrupo.codigo})` : selectedGrupo.nombre);
      return;
    }

    if (!value) {
      setQuery('');
    }
  }, [selectedGrupo, value]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        if (selectedGrupo) {
          setQuery(selectedGrupo.codigo ? `${selectedGrupo.nombre} (${selectedGrupo.codigo})` : selectedGrupo.nombre);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedGrupo]);

  const filteredGrupos = grupos
    .filter((grupo) => {
      const term = query.trim().toLowerCase();
      if (!term) return true;

      return (
        grupo.nombre?.toLowerCase().includes(term) ||
        grupo.codigo?.toLowerCase().includes(term)
      );
    })
    .slice(0, 12);

  const handleSelect = (grupo) => {
    onChange(grupo);
    setQuery(grupo.codigo ? `${grupo.nombre} (${grupo.codigo})` : grupo.nombre);
    setOpen(false);
  };

  const handleInputChange = (event) => {
    const nextQuery = event.target.value;
    setQuery(nextQuery);
    setOpen(true);

    if (selectedGrupo && nextQuery !== (selectedGrupo.codigo ? `${selectedGrupo.nombre} (${selectedGrupo.codigo})` : selectedGrupo.nombre)) {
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
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
          {filteredGrupos.length > 0 ? (
            filteredGrupos.map((grupo) => (
              <button
                key={grupo.id}
                type="button"
                onClick={() => handleSelect(grupo)}
                className="w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50 last:border-b-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{grupo.nombre}</p>
                    <p className="truncate text-xs text-gray-500">
                      {grupo.codigo || 'Sin codigo'}
                    </p>
                  </div>
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    grupo.activo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {estadoGrupoLabel(grupo)}
                  </span>
                </div>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-sm text-gray-500">No se encontraron grupos</p>
          )}
        </div>
      )}

  

      <InputError message={error} className="mt-2" />
    </div>
  );
}
