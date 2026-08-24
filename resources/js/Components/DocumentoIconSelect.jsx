import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import { DOCUMENTO_ICONOS, DEFAULT_DOCUMENTO_ICONO } from '@/utils/documentoIcons';

/**
 * Select visual de iconos Lucide. Guarda el nombre del icono (string),
 * no el componente, para poder persistirlo en JSON y reutilizarlo en otras pantallas.
 */
export default function DocumentoIconSelect({
  id,
  label = 'Icono',
  value,
  onChange,
  error,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const selected =
    DOCUMENTO_ICONOS.find((item) => item.name === value) ||
    DOCUMENTO_ICONOS.find((item) => item.name === DEFAULT_DOCUMENTO_ICONO);
  const SelectedIcon = selected.Icon;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <InputLabel htmlFor={id} value={label} />
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="mt-1 flex w-full items-center gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-left shadow-sm transition-colors hover:border-red-300 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50">
          <SelectedIcon className="h-5 w-5 text-red-600" strokeWidth={1.75} />
        </span>
        <span className="flex-1 truncate text-sm text-gray-900">{selected.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Iconos disponibles"
          className="absolute z-20 mt-1 w-full min-w-[280px] rounded-xl border border-gray-200 bg-white p-3 shadow-lg"
        >
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {DOCUMENTO_ICONOS.map((item) => {
              const isSelected = item.name === selected.name;

              return (
                <button
                  key={item.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  title={item.label}
                  onClick={() => {
                    onChange(item.name);
                    setOpen(false);
                  }}
                  className={`flex h-11 w-full items-center justify-center rounded-xl bg-red-50 transition-all hover:bg-red-100 ${
                    isSelected ? 'ring-2 ring-red-500 ring-offset-1' : ''
                  }`}
                >
                  <item.Icon className="h-5 w-5 text-red-600" strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-xs text-gray-500">{selected.label}</p>
        </div>
      )}

      <InputError message={error} className="mt-2" />
    </div>
  );
}
