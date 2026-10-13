import { useRef } from 'react';

/** Igual que WhatsAppService::LIMITE_MENSAJE_SEGUIMIENTO. */
export const LIMITE_MENSAJE_SEGUIMIENTO = 1500;

export const HUECOS_MENSAJE = [
  { token: '{padre}', etiqueta: 'Padre' },
  { token: '{hijo}', etiqueta: 'Hijo' },
  { token: '{grupo}', etiqueta: 'Grupo' },
  { token: '{subgrupo}', etiqueta: 'Subgrupo' },
  { token: '{hora}', etiqueta: 'Hora' },
  { token: '{mapa}', etiqueta: 'Mapa' },
];

const RE_HUECO = /\{(?:padre|hijo|grupo|subgrupo|hora|mapa)\}/;

export function mensajeTieneHuecos(texto) {
  return RE_HUECO.test(texto || '');
}

/** Sin huecos, la plantilla fija siempre pide el mapa. Con huecos, solo si está {mapa}. */
export function mensajeRequiereMapa(texto) {
  if (!mensajeTieneHuecos(texto)) {
    return true;
  }

  return (texto || '').includes('{mapa}');
}

/**
 * Inserta el hueco donde está el cursor. Si el campo no está enfocado, lo agrega al final.
 * onMouseDown preventDefault en el botón evita que el textarea pierda la selección.
 */
export function insertarHueco(valor, inicio, fin, token, enfocado) {
  const texto = valor || '';
  const desde = enfocado ? (inicio ?? texto.length) : texto.length;
  const hasta = enfocado ? (fin ?? texto.length) : texto.length;
  const siguiente = `${texto.slice(0, desde)}${token}${texto.slice(hasta)}`;

  if (siguiente.length > LIMITE_MENSAJE_SEGUIMIENTO) {
    return { texto, cursor: desde };
  }

  return { texto: siguiente, cursor: desde + token.length };
}

export function useInsercionHueco(valor, asignar) {
  const ref = useRef(null);

  const insertar = (token) => {
    const nodo = ref.current;
    const enfocado = Boolean(nodo && document.activeElement === nodo);
    const { texto, cursor } = insertarHueco(
      valor,
      nodo?.selectionStart,
      nodo?.selectionEnd,
      token,
      enfocado,
    );

    if (texto === (valor || '')) {
      return;
    }

    asignar(texto);
    requestAnimationFrame(() => {
      const campo = ref.current;
      if (!campo) return;
      campo.focus();
      campo.setSelectionRange(cursor, cursor);
    });
  };

  return { ref, insertar };
}

export function BotonesHuecosMensaje({ onInsert, disabled = false }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Insertar dato en el mensaje">
      {HUECOS_MENSAJE.map((hueco) => (
        <button
          key={hueco.token}
          type="button"
          disabled={disabled}
          title={`Insertar ${hueco.token}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onInsert(hueco.token)}
          className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:border-gray-400 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {hueco.etiqueta}
        </button>
      ))}
    </div>
  );
}

export function AyudaHuecosMensaje({ className = '', children }) {
  return (
    <p className={`text-xs text-gray-500 ${className}`}>
      {children || 'Al enviar, cada familia recibe su dato. Si no usas ningún botón, el aviso sale con el formato de siempre.'}
    </p>
  );
}
