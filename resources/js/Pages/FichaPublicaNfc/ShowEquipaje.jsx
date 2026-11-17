import React, { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import AutomaticModeResult from '@/Pages/FichaPublicaNfc/AutomaticModeResult';
import { useWhatsAppPadreNfc, WhatsAppPadreModal } from '@/Pages/FichaPublicaNfc/WhatsAppPadreModal';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Info,
  MapPin,
  MessageCircle,
  ListChecks,
  Palette,
  Phone,
  ShieldCheck,
  Tag,
  UserRound,
  Plane,
} from 'lucide-react';

function formatShortDate(dateString) {
  if (!dateString) return null;

  return new Date(dateString).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateRange(startDate, endDate) {
  const start = formatShortDate(startDate);
  const end = formatShortDate(endDate);

  if (!start && !end) return null;
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

function formatDateTime(dateString) {
  if (!dateString) return null;

  return new Date(dateString).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim() !== '';
  return value != null && value !== '';
}

function displayValue(value) {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }

  return hasValue(value) ? value : '—';
}

function imageUrl(path) {
  if (!path) return null;

  if (/^https?:\/\//i.test(path)) {
    try {
      const { pathname, search } = new URL(path);
      return `${pathname}${search}`;
    } catch {
      return path;
    }
  }

  return path.startsWith('/') ? path : `/${path}`;
}

function DetailRow({ icon: Icon, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" strokeWidth={1.75} />
      <div className="min-w-0 text-sm text-gray-700">{children}</div>
    </div>
  );
}

function InfoField({ label, value }) {
  if (!hasValue(value)) return null;

  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-gray-900">{displayValue(value)}</p>
    </div>
  );
}

function ActionButton({ color, icon: Icon, title, subtitle, href, onClick, disabled = false }) {
  const colorClasses = {
    green: 'bg-[#108948] hover:bg-[#0d7340]',
    blue: 'bg-[#0061D5] hover:bg-[#004fb0]',
  };

  const className = `flex w-full items-center gap-4 rounded-2xl px-5 py-4 text-left text-white shadow-md transition-colors ${colorClasses[color]} ${disabled ? 'cursor-not-allowed opacity-60 hover:bg-inherit' : ''
    }`;

  const content = (
    <>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
        <Icon className="h-6 w-6" strokeWidth={1.75} />
      </div>
      <div className="min-w-0">
        <p className="text-base font-semibold leading-tight">{title}</p>
        <p className="mt-1 text-sm text-white/85">{subtitle}</p>
      </div>
    </>
  );

  if (href && !disabled) {
    return (
      <a href={href} className={className} target={href.startsWith('https://') ? '_blank' : undefined} rel={href.startsWith('https://') ? 'noreferrer' : undefined}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {content}
    </button>
  );
}

function PublicHeader() {
  return (
    <div className="relative bg-white">
      <div className="relative overflow-hidden bg-[#108948] pr-28 pb-2 pl-4 pt-2 sm:pr-36 sm:pl-6">
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <ShieldCheck className="h-6 w-6 text-white" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 text-white">
            <p className="text-lg font-bold uppercase tracking-wide">Interfaz pública</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ disponible }) {
  return (
    <div className="flex items-center justify-center gap-3 px-4 py-6">
      <div
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${disponible ? 'bg-green-50 text-[#108948]' : 'bg-red-50 text-red-600'
          }`}
      >
        {disponible ? (
          <CheckCircle2 className="h-8 w-8" strokeWidth={1.75} />
        ) : (
          <Info className="h-8 w-8" strokeWidth={1.75} />
        )}
      </div>
      <div>
        <p className={`text-lg font-bold ${disponible ? 'text-[#108948]' : 'text-red-600'}`}>
          {disponible ? 'Maleta identificada' : 'Ficha no disponible'}
        </p>
        <p className="mt-1 text-sm text-gray-500">
          {disponible ? 'Información pública del equipaje' : 'No hay información pública para mostrar'}
        </p>
      </div>
    </div>
  );
}

function SuitcaseCard({ ficha, token }) {
  const equipaje = ficha.equipaje;

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
              <Briefcase className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="break-words text-2xl font-bold text-gray-900">
                {equipaje?.tipo_maleta
                  || (ficha.participante?.nombre_completo
                    ? `Maleta de ${ficha.participante.nombre_completo}`
                    : 'Maleta identificada')}
              </h2>
              {hasValue(equipaje?.num_etiqueta) && (
                <p className="mt-1 text-sm text-gray-500">Etiqueta: {equipaje.num_etiqueta}</p>
              )}
            </div>
          </div>

          {token && (
            <a
              href={route('ficha-publica.maleta.pdf', token)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#108948] px-3 py-1.5 text-sm font-medium text-[#108948] transition hover:bg-green-50"
            >
              <FileText className="h-4 w-4" strokeWidth={1.75} />
              Ver PDF
            </a>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {hasValue(ficha.participante?.nombre_completo) && (
            <DetailRow icon={UserRound}>
              <span>
                Participante: <span className="font-medium text-gray-900">{ficha.participante.nombre_completo}</span>
              </span>
            </DetailRow>
          )}

          {hasValue(equipaje?.num_etiqueta) && (
            <DetailRow icon={Tag}>
              <span>
                Etiqueta: <span className="font-medium text-gray-900">{equipaje.num_etiqueta}</span>
              </span>
            </DetailRow>
          )}

          {hasValue(equipaje?.color) && (
            <DetailRow icon={Palette}>
              <span>
                Color: <span className="font-medium text-gray-900">{equipaje.color}</span>
              </span>
            </DetailRow>
          )}

          {hasValue(equipaje?.lugar_registro) && (
            <DetailRow icon={MapPin}>
              <span>
                Lugar de registro: <span className="font-medium text-gray-900">{equipaje.lugar_registro}</span>
              </span>
            </DetailRow>
          )}

          {hasValue(equipaje?.marca) && (
            <DetailRow icon={Tag}>
              <span>
                Marca: <span className="font-medium text-gray-900">{equipaje.marca}</span>
              </span>
            </DetailRow>
          )}

          {ficha.participante?.telefonos_emergencia?.length > 0 && (
            <DetailRow icon={Phone}>
              <div>
                <span className="block">Teléfonos de emergencia:</span>
                <div className="mt-1 space-y-1">
                  {ficha.participante.telefonos_emergencia.map((telefono) => (
                    <p key={telefono} className="font-medium text-gray-900">
                      {telefono}
                    </p>
                  ))}
                </div>
              </div>
            </DetailRow>
          )}

          {hasValue(equipaje?.caracteristicas) && (
            <DetailRow icon={ListChecks}>
              <span>
                Características: <span className="font-medium text-gray-900">{equipaje.caracteristicas}</span>
              </span>
            </DetailRow>
          )}


        </div>
      </div>
    </div>
  );
}

function JourneyCard({ viaje }) {
  const paqueteLabel = [viaje?.paquete_nombre, viaje?.paquete_destino].filter(Boolean).join(' – ');
  const fechas = formatDateRange(viaje?.fecha_inicio, viaje?.fecha_fin);

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-gray-900">Datos del viaje</h3>

        <div className="mt-4 space-y-3">
          {viaje?.grupo_nombre && (
            <DetailRow icon={GraduationCap}>
              <span>
                Institución: <span className="font-medium text-gray-900">{viaje.grupo_nombre}</span>
              </span>
            </DetailRow>
          )}
          {viaje?.aerolinea && (
            <DetailRow icon={Plane}>
              <span>
                Vuelo: <span className="font-medium text-gray-900">{viaje.aerolinea} - {viaje.codigo_vuelo}</span>
              </span>
            </DetailRow>
          )}

          {paqueteLabel && (
            <DetailRow icon={Briefcase}>
              <span>
                Paquete: <span className="font-medium text-gray-900">{paqueteLabel}</span>
              </span>
            </DetailRow>
          )}

          {fechas && (
            <DetailRow icon={Calendar}>
              <span>
                Fecha: <span className="font-medium text-gray-900">{fechas}</span>
              </span>
            </DetailRow>
          )}

          {viaje?.subgrupo_nombre && (
            <DetailRow icon={UserRound}>
              <span>
                Subgrupo: <span className="font-medium text-gray-900">{viaje.subgrupo_nombre}</span>
              </span>
            </DetailRow>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y border-t border-gray-100 bg-[#f4faf6] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <InfoField label="Coordinador" value={viaje?.coordinador_nombre} />
        </div>
        <div className="p-5">
          <InfoField label="Teléfono coordinador" value={viaje?.coordinador_telefono} />
        </div>
      </div>
    </div>
  );
}

function GalleryCard({ imagenes, onSelectImage }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <ImageIcon className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Imágenes de referencia</h3>
            <p className="text-sm text-gray-500">
              {imagenes.length > 0 ? 'Toca una imagen para ampliarla.' : 'No hay imágenes registradas.'}
            </p>
          </div>
        </div>

        {imagenes.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {imagenes.map((path, index) => (
              <button
                key={`${path}-${index}`}
                type="button"
                onClick={() => onSelectImage(imageUrl(path))}
                className="overflow-hidden rounded-2xl border border-red-100 bg-red-50 shadow-sm transition hover:shadow-md"
              >
                <img
                  src={imageUrl(path)}
                  alt={`Imagen de maleta ${index + 1}`}
                  className="h-32 w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function mensajeFichaPendiente(ficha) {
  if (ficha.vinculacion_pendiente) {
    return 'La etiqueta identifica al estudiante y su viaje. Las fotos se verán cuando el apoderado registre la maleta y esta etiqueta quede vinculada a esa pieza.';
  }

  if (ficha.hay_maletas_registradas) {
    return 'Hay maletas registradas de este alumno. Esta etiqueta todavía no está vinculada a una de ellas.';
  }

  return 'La etiqueta ya está asignada al alumno. Las fotos se verán cuando esta etiqueta quede vinculada a una maleta registrada.';
}

function UnavailableCard({ motivo }) {
  return (
    <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
      <p className="text-base font-medium text-gray-900">{motivo}</p>
    </div>
  );
}

export default function Show({
  disponible,
  puede_enviar_whatsapp = false,
  token = null,
  ficha = null,
  motivo = null,
  automatic_mode_result = null,
}) {
  const [selectedImage, setSelectedImage] = useState(null);
  const whatsapp = useWhatsAppPadreNfc(token, ficha);

  const imagenes = useMemo(
    () => ficha?.equipaje?.imagenes_urls ?? ficha?.equipaje?.imagenes ?? [],
    [ficha]
  );
  const viaje = ficha?.viaje;

  return (
    <div className="min-h-screen bg-[#f3f6f8]">
      <Head
        title={
          disponible
            ? ficha?.equipaje?.num_etiqueta
              || ficha?.equipaje?.tipo_maleta
              || ficha?.participante?.nombre_completo
              || 'Ficha de maleta'
            : 'Ficha no disponible'
        }
      />

      <PublicHeader />
      <StatusBadge disponible={disponible} />

      <div className="mx-auto max-w-lg space-y-4 px-4 pb-8 sm:px-6">
        <AutomaticModeResult result={automatic_mode_result} />
        {disponible ? (
          <>
            <SuitcaseCard ficha={ficha} token={token} />

            {ficha?.ficha_pendiente && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Ficha de maleta pendiente</p>
                <p className="mt-1">{mensajeFichaPendiente(ficha)}</p>
              </div>
            )}

            <JourneyCard viaje={viaje} />

            <div className="space-y-3 pt-1">
              <ActionButton
                color="green"
                icon={Phone}
                title="Llamar al coordinador"
                subtitle={
                  viaje?.tc_puede_llamar
                    ? 'Contacto directo del viaje'
                    : viaje?.tc_telefono_error || 'Número no disponible'
                }
                href={viaje?.tc_puede_llamar ? `tel:${viaje.tc_telefono_llamar}` : undefined}
                onClick={
                  viaje?.tc_puede_llamar
                    ? undefined
                    : () =>
                      window.alert(
                        viaje?.tc_telefono_error || 'No se puede llamar al coordinador en este momento.'
                      )
                }
              />
              {puede_enviar_whatsapp && !ficha?.vinculacion_pendiente && (
                <ActionButton
                  color="green"
                  icon={MessageCircle}
                  title="Enviar WhatsApp a Apoderado"
                  subtitle={whatsapp.tieneDestinos ? 'Padre y contacto de emergencia' : 'No hay teléfonos registrados'}
                  onClick={whatsapp.abrir}
                  disabled={whatsapp.enviando || !whatsapp.tieneDestinos}
                />
              )}
            </div>

            {puede_enviar_whatsapp && !ficha?.vinculacion_pendiente && (
              <WhatsAppPadreModal
                show={whatsapp.modalAbierto}
                mensaje={whatsapp.mensaje}
                urlMapa={whatsapp.urlMapa}
                usarPlantilla={whatsapp.usarPlantilla}
                itinerario={ficha?.itinerario}
                disponibles={whatsapp.disponibles}
                error={whatsapp.error}
                enviando={whatsapp.enviando}
                onClose={whatsapp.cerrar}
                onChangeMensaje={whatsapp.setMensaje}
                onChangeUrlMapa={whatsapp.setUrlMapa}
                onChangeUsarPlantilla={whatsapp.setUsarPlantilla}
                onSubmit={whatsapp.enviar}
              />
            )}

            <GalleryCard imagenes={imagenes} onSelectImage={setSelectedImage} />

          
          </>
        ) : (
          <UnavailableCard motivo={motivo} />
        )}
      </div>

      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h3 className="text-base font-semibold text-gray-900">Imagen de la maleta</h3>
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              >
                Cerrar
              </button>
            </div>
            <div className="bg-black p-2">
              <img
                src={selectedImage}
                alt="Imagen ampliada de la maleta"
                className="max-h-[80vh] w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
