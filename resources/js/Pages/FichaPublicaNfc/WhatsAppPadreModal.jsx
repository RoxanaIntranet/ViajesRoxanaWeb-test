import { useEffect, useMemo, useState } from 'react';
import Modal from '@/Components/Modal';
import { Select } from '@/Components/ui';
import { AyudaHuecosMensaje, BotonesHuecosMensaje, LIMITE_MENSAJE_SEGUIMIENTO, mensajeRequiereMapa, OpcionSinPlantilla, useInsercionHueco } from '@/Components/HuecosMensaje';
import { showToast } from '@/utils/swal';
import { MessageCircle } from 'lucide-react';

async function parseJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function mensajeErrorApi(data, fallback) {
  const raw = typeof data?.message === 'string' ? data.message.trim() : '';

  // APP_DEBUG puede devolver SQLSTATE; no lo mostramos en el modal.
  if (!raw || /SQLSTATE|SQL:|Exception/i.test(raw)) {
    return fallback;
  }

  return raw;
}

/** 429 de Laravel (`throttle`) llega en inglés si no hay limiter con mensaje propio. */
function mensajeErrorWhatsapp(response, data) {
  if (response.status === 429 || /too many attempts/i.test(String(data?.message || ''))) {
    const raw = typeof data?.message === 'string' ? data.message.trim() : '';
    if (raw && !/too many attempts/i.test(raw)) {
      return raw;
    }

    const retryAfter = Number(response.headers.get('Retry-After'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return `Demasiados mensajes seguidos. Espera ${retryAfter} segundos e inténtalo de nuevo.`;
    }

    return 'Demasiados mensajes seguidos. Espera un momento e inténtalo de nuevo.';
  }

  const primerError = Object.values(data?.errors || {}).flat()[0];

  return primerError || mensajeErrorApi(data, 'No se pudo enviar el mensaje.');
}

/** Texto corto en el <option>; el textarea recibe el mensaje completo. */
function etiquetaOpcionItinerario(item) {
  const texto = String(item.mensaje || '').replace(/\s+/g, ' ').trim();
  const corto = texto.length > 80 ? `${texto.slice(0, 80)}…` : texto;

  return `${item.hora} — ${corto || 'Sin texto'}`;
}

export function WhatsAppPadreModal({
  show,
  mensaje,
  urlMapa,
  usarPlantilla = true,
  itinerario,
  disponibles,
  error,
  enviando,
  onClose,
  onChangeMensaje,
  onChangeUrlMapa,
  onChangeUsarPlantilla,
  onSubmit,
}) {
  const dias = itinerario?.dias ?? [];
  const esUnSoloDia = itinerario?.es_un_solo_dia ?? true;
  const [fechaItinerario, setFechaItinerario] = useState('');
  const [itinerarioId, setItinerarioId] = useState('');

  useEffect(() => {
    if (!show) return;

    const diasItinerario = itinerario?.dias ?? [];
    const hoy = itinerario?.fecha_hoy || '';
    const inicial = diasItinerario.some((dia) => dia.fecha === hoy)
      ? hoy
      : diasItinerario[0]?.fecha || '';
    setFechaItinerario(inicial);
    setItinerarioId('');
  }, [show, itinerario]);

  const diaSeleccionado = useMemo(
    () => dias.find((dia) => dia.fecha === fechaItinerario) || null,
    [dias, fechaItinerario]
  );
  const mensajesDelDia = diaSeleccionado?.items ?? [];
  const hayItinerarioEnElGrupo = dias.some((dia) => dia.items?.length > 0);
  const { ref: mensajeRef, insertar } = useInsercionHueco(mensaje, onChangeMensaje);

  const cambiarFechaItinerario = (fecha) => {
    setFechaItinerario(fecha);
    setItinerarioId('');
  };

  const aplicarMensajeItinerario = (id) => {
    setItinerarioId(id);
    if (!id) return;

    const item = mensajesDelDia.find((mensajeItem) => String(mensajeItem.id) === String(id));
    if (!item) return;

    onChangeMensaje(item.mensaje);
    onChangeUsarPlantilla?.(item.usar_plantilla !== false);
  };

  return (
    <Modal show={show} onClose={onClose} maxWidth="md" closeable={!enviando}>
      <div className="flex max-h-[calc(100dvh-3rem)] flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-50 text-[#108948]">
              <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Enviar mensaje por WhatsApp</h3>
              <p className="text-sm text-gray-500">El texto se envía como lo escribes. Los botones ponen el dato de cada familia.</p>
            </div>
          </div>

          <div className="space-y-1 text-sm text-gray-700">
            <p>
              <span className="font-medium text-gray-900">
                {disponibles?.padre?.nombre || 'Apoderado'}
              </span>
              {' · '}
              {disponibles?.padre?.telefono || 'Sin teléfono'}
            </p>
            <p>
              <span className="font-medium text-gray-900">Emergencia</span>
              {' · '}
              {disponibles?.emergencia?.telefono || 'Sin teléfono'}
            </p>
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              Mensaje del itinerario
            </p>
            <div className={`mt-3 grid grid-cols-1 gap-3 ${esUnSoloDia ? '' : 'sm:grid-cols-2'}`}>
              {!esUnSoloDia && (
                <div>
                  <label htmlFor="fecha_itinerario_nfc" className="mb-1 block text-xs font-semibold text-gray-600">
                    Día del viaje
                  </label>
                  <Select
                    id="fecha_itinerario_nfc"
                    value={fechaItinerario}
                    onChange={(event) => cambiarFechaItinerario(event.target.value)}
                    disabled={enviando || dias.length === 0}
                  >
                    {dias.length === 0 ? (
                      <option value="">Sin fechas de viaje</option>
                    ) : (
                      dias.map((dia) => (
                        <option key={dia.fecha} value={dia.fecha}>
                          Día {dia.numero} — {dia.etiqueta}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              )}
              <div>
                {!esUnSoloDia && (
                  <label htmlFor="itinerario_id_nfc" className="mb-1 block text-xs font-semibold text-gray-600">
                    Mensaje
                  </label>
                )}
                <Select
                  id="itinerario_id_nfc"
                  value={itinerarioId}
                  onChange={(event) => aplicarMensajeItinerario(event.target.value)}
                  disabled={enviando || mensajesDelDia.length === 0}
                >
                  <option value="">
                    {mensajesDelDia.length === 0
                      ? 'No hay mensajes en este día'
                      : 'Elegir un mensaje del itinerario'}
                  </option>
                  {mensajesDelDia.map((item) => (
                    <option key={item.id} value={item.id}>
                      {etiquetaOpcionItinerario(item)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {!hayItinerarioEnElGrupo
                ? 'Este grupo aún no tiene itinerario. Escribe el aviso a mano.'
                : mensajesDelDia.length === 0
                  ? 'No hay mensajes de itinerario en esta fecha. Elige otro día o escribe el aviso a mano.'
                  : 'Al elegir un mensaje se copia al recuadro; puede editarlo antes de enviar.'}
            </p>
          </div>

          <div className="mt-4">
            <label htmlFor="url-mapa-whatsapp" className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              Enlace del mapa
            </label>
            <input
              id="url-mapa-whatsapp"
              type="url"
              value={urlMapa}
              onChange={(event) => onChangeUrlMapa(event.target.value)}
              disabled={enviando}
              placeholder="https://gps..."
              className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-green-600 focus:ring-green-600"
            />
          </div>

          <div className="mt-4">
            <label htmlFor="mensaje-whatsapp" className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              Mensaje para los padres
            </label>
            <div className="mt-2">
              <BotonesHuecosMensaje onInsert={insertar} disabled={enviando} />
              <AyudaHuecosMensaje className="mt-1.5">
                {usarPlantilla
                  ? 'Sin botones, este aviso se envuelve en el saludo, el hijo y el mapa.'
                  : 'El texto sale tal cual. Los botones ponen el dato de cada familia.'}
              </AyudaHuecosMensaje>
              <OpcionSinPlantilla
                id="sin-plantilla-ficha"
                checked={!usarPlantilla}
                disabled={enviando}
                onChange={(sinPlantilla) => onChangeUsarPlantilla?.(!sinPlantilla)}
              />
            </div>
            <textarea
              ref={mensajeRef}
              id="mensaje-whatsapp"
              rows={6}
              maxLength={LIMITE_MENSAJE_SEGUIMIENTO}
              value={mensaje}
              onChange={(event) => onChangeMensaje(event.target.value)}
              disabled={enviando}
              className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-green-600 focus:ring-green-600"
              placeholder="Sr {padre}, su hijo {hijo} ya va en camino."
            />
            <div className="mt-2 flex items-center justify-end text-xs text-gray-500">
              <span>{mensaje?.length || 0}/{LIMITE_MENSAJE_SEGUIMIENTO}</span>
            </div>
          </div>

          {error && (
            <p className="mt-3 max-h-24 overflow-y-auto break-words text-sm text-red-600">
              {error}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-gray-100 bg-white px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={enviando}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={enviando}
            className="rounded-xl bg-[#108948] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0d7340] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? 'Enviando...' : 'Enviar WhatsApp'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Mismo aviso de la ficha del alumno: itinerario del grupo, mapa y plantilla de seguimiento.
 * El POST usa el token de la pulsera (alumno o maleta).
 */
export function useWhatsAppPadreNfc(token, ficha) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [urlMapa, setUrlMapa] = useState('');
  const [usarPlantilla, setUsarPlantilla] = useState(true);
  const [error, setError] = useState(null);

  const disponibles = {
    padre: ficha?.whatsapp?.padre?.disponible
      ? { nombre: ficha.whatsapp.padre.nombre || 'Apoderado', telefono: ficha.whatsapp.padre.telefono_display }
      : null,
    emergencia: ficha?.whatsapp?.emergencia?.disponible
      ? { nombre: 'Emergencia', telefono: ficha.whatsapp.emergencia.telefono_display }
      : null,
  };
  const tieneDestinos = Boolean(disponibles.padre || disponibles.emergencia);

  const abrir = () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    if (!tieneDestinos) {
      window.alert('No hay teléfonos registrados para enviar WhatsApp.');
      return;
    }

    setMensaje('');
    setUrlMapa(ficha?.itinerario?.url_mapa || '');
    setUsarPlantilla(true);
    setError(null);
    setModalAbierto(true);
  };

  const cerrar = () => {
    if (enviando) return;

    setModalAbierto(false);
    setMensaje('');
    setUrlMapa('');
    setError(null);
  };

  const enviar = async () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    const texto = (mensaje || '').trim();
    const mapa = (urlMapa || '').trim();

    if (!texto) {
      setError('Escribe un mensaje para enviar.');
      return;
    }

    if (mensajeRequiereMapa(texto, usarPlantilla) && !mapa) {
      setError('Pega el enlace de seguimiento GPS de este subgrupo.');
      return;
    }

    setEnviando(true);
    setError(null);

    try {
      const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
      const response = await fetch(route('ficha-publica.whatsapp', token), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify({ mensaje: texto, url_mapa: mapa, usar_plantilla: usarPlantilla }),
      });

      const data = await parseJsonResponse(response);

      if (!response.ok) {
        throw new Error(mensajeErrorWhatsapp(response, data));
      }

      setModalAbierto(false);
      setMensaje('');
      setUrlMapa('');
      showToast(data.message || 'Mensaje enviado por WhatsApp.');
    } catch (err) {
      setError(err.message || 'No se pudo enviar el mensaje por WhatsApp.');
    } finally {
      setEnviando(false);
    }
  };

  return {
    modalAbierto,
    enviando,
    mensaje,
    urlMapa,
    usarPlantilla,
    error,
    disponibles,
    tieneDestinos,
    abrir,
    cerrar,
    enviar,
    setMensaje,
    setUrlMapa,
    setUsarPlantilla,
  };
}
