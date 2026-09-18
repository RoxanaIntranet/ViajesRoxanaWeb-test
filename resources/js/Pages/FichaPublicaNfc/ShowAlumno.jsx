import React, { useEffect, useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import { Select } from '@/Components/ui';
import { showToast } from '@/utils/swal';
import {
  AlertTriangle,
  Apple,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  Heart,
  Hospital,
  Info,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Pill,
  Shield,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
  Syringe,
  Trophy,
  UtensilsCrossed,
  Luggage,
  Users,
} from 'lucide-react';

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

function formatShortDate(dateString) {
  if (!dateString) return null;

  return new Date(`${dateString}T00:00:00`).toLocaleDateString('es-PE', {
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
      <p className="mt-1 text-sm font-medium text-gray-900 break-words">{displayValue(value)}</p>
    </div>
  );
}

function MedicalField({ label, value }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-gray-900 break-words">{displayValue(value)}</p>
    </div>
  );
}

function HealthSection({ title, icon: Icon, children, visible = true }) {
  if (!visible) return null;

  return (
    <div className="rounded-xl border border-red-100 bg-red-50/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-[#A52A2A]" strokeWidth={1.75} />
        <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function NutritionSection({ title, icon: Icon, children, visible = true }) {
  if (!visible) return null;

  return (
    <div className="rounded-xl border border-orange-100 bg-orange-50/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-orange-600" strokeWidth={1.75} />
        <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function ActionButton({ color, icon: Icon, title, subtitle, href, onClick, disabled = false }) {
  const colorClasses = {
    green: 'bg-[#108948] hover:bg-[#0d7340]',
    blue: 'bg-[#0061D5] hover:bg-[#004fb0]',
    orange: 'bg-[#F2991A] hover:bg-[#d98612]',
  };

  const className = `flex w-full items-center gap-4 rounded-2xl px-5 py-4 text-left text-white shadow-md transition-colors ${colorClasses[color]} ${
    disabled ? 'cursor-not-allowed opacity-60 hover:bg-inherit' : ''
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

  // tel: / enlaces externos: <a>; si no, botón (p. ej. aviso de número inválido)
  if (href && !disabled) {
    return (
      <a href={href} className={className}>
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
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${
          disponible ? 'bg-green-50 text-[#108948]' : 'bg-red-50 text-red-600'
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
          {disponible ? 'Pulsera identificada' : 'Ficha no disponible'}
        </p>
        <p className="mt-1 text-sm text-gray-500">
          {disponible ? 'Información del alumno' : 'No hay información pública para mostrar'}
        </p>
      </div>
    </div>
  );
}

function StudentCard({ ficha, autenticado = false }) {
  const viaje = ficha.viaje;
  const paqueteLabel = [viaje?.paquete_nombre, viaje?.paquete_destino].filter(Boolean).join(' – ');
  const fechas = formatDateRange(viaje?.fecha_inicio, viaje?.fecha_fin);
  const coordinadorTelefono = viaje?.coordinador_telefono || ficha.telefonos_emergencia?.[0] || null;

  const perfilItems = [
    { icon: Sparkles, label: 'Pasatiempos', value: ficha.pasatiempos },
    { icon: Trophy, label: 'Deportes', value: ficha.deportes },
    { icon: UtensilsCrossed, label: 'Plato favorito', value: ficha.plato_favorito },
    { icon: Palette, label: 'Color favorito', value: ficha.color_favorito },
  ].filter((item) => hasValue(item.value));

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="p-5 sm:p-6">
        <h2 className="text-2xl font-bold text-gray-900 break-words">{ficha.nombre_completo}</h2>

        <div className="mt-5 space-y-3">
          {viaje?.grupo_nombre && (
            <DetailRow icon={GraduationCap}>
              <span className="font-medium text-gray-900">{viaje.grupo_nombre}</span>
              <span className="font-medium text-gray-900"> - {viaje.subgrupo_nombre}</span>
            </DetailRow>
          )}

          

          {fechas && (
            <DetailRow icon={Calendar}>
              <span>
                Fecha: <span className="font-medium text-gray-900">{fechas}</span>
              </span>
            </DetailRow>
          )}

          {ficha.telefonos_emergencia?.length > 0 && (
            <DetailRow icon={Phone}>
              <div>
                <span className="block">Teléfonos de emergencia:</span>
                <div className="mt-1 space-y-1">
                  {ficha.telefonos_emergencia.map((telefono) => (
                    <p key={telefono} className="font-medium text-gray-900">
                      {telefono}
                    </p>
                  ))}
                </div>
              </div>
            </DetailRow>
          )}
        </div>
      </div>

      {autenticado ? (
        <div className="grid grid-cols-1 divide-y border-t border-gray-100 bg-[#f4faf6] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="flex items-start gap-3 p-5">
            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#108948]" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Coordinador responsable</p>
              <p className="mt-1 text-sm font-semibold text-gray-900 break-words">
                {displayValue(viaje?.coordinador_nombre)}
              </p>
              {coordinadorTelefono && (
                <p className="mt-1 text-sm text-gray-600">{coordinadorTelefono}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 p-5">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#108948]" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Viaje supervisado por</p>
              <p className="mt-1 text-sm font-semibold text-gray-900">Viajes Roxana 24/7</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-t border-gray-100 bg-[#f4faf6] p-5">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#108948]" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Viaje supervisado por</p>
              <p className="mt-1 text-sm font-semibold text-gray-900">Viajes Roxana 24/7</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MedicalCard({ salud }) {
  // Por defecto: vista resumida ("Ver más"); el detalle se abre al expandir.
  const [expanded, setExpanded] = useState(false);

  if (!salud) {
    return null;
  }

  const resumenAlergias = salud.detalle_alergia || '—';
  const resumenMedicamentos = salud.nombre_medicamento
    ? [salud.nombre_medicamento, salud.condicion_medica ? `(${salud.condicion_medica})` : null]
        .filter(Boolean)
        .join(' ')
    : '—';
  const resumenCondiciones = salud.detalle_enfermedad || salud.condicion_medica || '—';

  const tieneTratamientos =
    salud.recibe_tratamientos === 'Sí' ||
    hasValue(salud.condicion_medica) ||
    hasValue(salud.nombre_medicamento);

  const tieneEnfermedad =
    hasValue(salud.detalle_enfermedad) ||
    hasValue(salud.medicamento_enfermedad) ||
    hasValue(salud.observaciones_enfermedad);

  const tieneAlergias =
    hasValue(salud.detalle_alergia) ||
    hasValue(salud.medicamento_control) ||
    hasValue(salud.observaciones_alergia);

  const tieneVacunas = hasValue(salud.vacunas_checklist);
  const tieneSeguroParticular = salud.tiene_seguro_particular === 'Sí';

  return (
    <div className="overflow-hidden rounded-2xl border border-red-100 bg-white shadow-sm">
      <div className="border-t-4 border-[#A52A2A]" />

      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-[#A52A2A]">
            <Heart className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-[#A52A2A]">
              Información médica de emergencia
            </h3>
            <p className="text-xs text-gray-500">Ficha de salud del participante</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#A52A2A]"
        >
          {expanded ? 'Ver menos' : 'Ver más'}
          <ChevronRight className={`h-4 w-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-red-50 px-5 py-4 sm:grid-cols-2">
        <MedicalField label="Tipo de sangre" value={salud.tipo_sangre} />
        <MedicalField label="Alergias" value={resumenAlergias} />
        <MedicalField label="Medicamentos" value={resumenMedicamentos} />
        <MedicalField label="Otras condiciones" value={resumenCondiciones} />
      </div>

      {expanded && (
        <div className="space-y-3 border-t border-red-50 px-5 py-4">
          <HealthSection title="Tratamientos actuales" icon={Pill} visible={tieneTratamientos || salud.recibe_tratamientos === 'No'}>
            <MedicalField label="¿Recibe tratamientos?" value={salud.recibe_tratamientos} />
            <InfoField label="Condición médica" value={salud.condicion_medica} />
            <InfoField label="Medicamento" value={salud.nombre_medicamento} />
            <InfoField label="Frecuencia" value={salud.frecuencia} />
            <InfoField label="Quién administra" value={salud.quien_administra} />
            <InfoField label="Observaciones" value={salud.observaciones} />
          </HealthSection>

          <HealthSection title="Enfermedades preexistentes" icon={Hospital} visible={tieneEnfermedad}>
            <InfoField label="Enfermedad" value={salud.detalle_enfermedad} />
            <InfoField label="Medicamento" value={salud.medicamento_enfermedad} />
            <InfoField label="Frecuencia" value={salud.frecuencia_enfermedad} />
            <InfoField label="Quién administra" value={salud.quien_administra_enfermedad} />
            <InfoField label="Observaciones" value={salud.observaciones_enfermedad} />
          </HealthSection>

          <HealthSection title="Alergias" icon={AlertTriangle} visible={tieneAlergias}>
            <InfoField label="Alergia" value={salud.detalle_alergia} />
            <InfoField label="Medicamento de control" value={salud.medicamento_control} />
            <InfoField label="Frecuencia" value={salud.frecuencia_alergia} />
            <InfoField label="Quién administra" value={salud.quien_administra_alergia} />
            <InfoField label="Observaciones" value={salud.observaciones_alergia} />
          </HealthSection>

          <HealthSection title="Vacunas recibidas" icon={Syringe} visible={tieneVacunas}>
            <MedicalField label="Vacunas" value={salud.vacunas_checklist} />
            <InfoField label="Dosis COVID-19" value={salud.dosis_covid} />
            <InfoField label="Efectos secundarios COVID-19" value={salud.efectos_covid} />
          </HealthSection>

          <HealthSection title="Seguro médico" icon={Shield} visible>
            <MedicalField label="Seguro de la agencia" value={salud.seguro_agencia} />
            <MedicalField label="¿Tiene seguro particular?" value={salud.tiene_seguro_particular} />
            <InfoField label="Nombre del seguro" value={tieneSeguroParticular ? salud.nombre_seguro : null} />
            <InfoField label="Administradora" value={tieneSeguroParticular ? salud.administradora : null} />
            <InfoField label="Número de póliza" value={tieneSeguroParticular ? salud.numero_poliza : null} />
            <InfoField label="Teléfono de contacto" value={tieneSeguroParticular ? salud.telefono_contacto : null} />
          </HealthSection>

          {hasValue(salud.informacion_adicional) && (
            <HealthSection title="Información adicional" icon={ClipboardList} visible>
              <div className="sm:col-span-2">
                <MedicalField label="Detalle" value={salud.informacion_adicional} />
              </div>
            </HealthSection>
          )}
        </div>
      )}
    </div>
  );
}

function formatNutricionMedida(value, unidad) {
  if (!hasValue(value)) return '—';
  return `${value} ${unidad}`;
}

function NutritionCard({ nutricion }) {
  const [expanded, setExpanded] = useState(false);

  if (!nutricion) {
    return null;
  }

  const resumenAlergias = nutricion.alimento_alergia || nutricion.tiene_alergia_alimentaria || '—';
  const resumenEvita = nutricion.alimento_evitar || nutricion.evita_alimentos || '—';
  const resumenDieta = nutricion.especificar_dieta || nutricion.tiene_dieta_especial || '—';
  const resumenPreferencias =
    nutricion.detalle_preferencia_alimentaria || nutricion.tiene_preferencia_alimentaria || '—';

  const tieneAlergias =
    hasValue(nutricion.alimento_alergia) ||
    hasValue(nutricion.reaccion_alergia) ||
    nutricion.tiene_alergia_alimentaria === 'Sí' ||
    nutricion.tiene_alergia_alimentaria === 'No';

  const tieneEvita =
    hasValue(nutricion.alimento_evitar) ||
    nutricion.evita_alimentos === 'Sí' ||
    nutricion.evita_alimentos === 'No';

  const tieneDieta =
    hasValue(nutricion.especificar_dieta) ||
    nutricion.tiene_dieta_especial === 'Sí' ||
    nutricion.tiene_dieta_especial === 'No';

  const tienePreferencias =
    hasValue(nutricion.detalle_preferencia_alimentaria) ||
    hasValue(nutricion.restriccion_cultural) ||
    hasValue(nutricion.necesidades_comidas) ||
    nutricion.tiene_preferencia_alimentaria === 'Sí' ||
    nutricion.tiene_preferencia_alimentaria === 'No';

  return (
    <div className="overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-sm">
      <div className="border-t-4 border-orange-500" />

      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
            <Apple className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-orange-600">
              Información nutricional
            </h3>
            <p className="text-xs text-gray-500">Ficha alimentaria del participante</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="inline-flex items-center gap-1 text-xs font-medium text-orange-600"
        >
          {expanded ? 'Ver menos' : 'Ver más'}
          <ChevronRight className={`h-4 w-4 transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-orange-50 px-5 py-4 sm:grid-cols-2">
        <MedicalField label="Peso" value={formatNutricionMedida(nutricion.peso, 'kg')} />
        <MedicalField label="Talla" value={formatNutricionMedida(nutricion.talla, 'cm')} />
        <MedicalField label="Intolerancia" value={resumenAlergias} />
        <MedicalField label="Alimentos que evita" value={resumenEvita} />
        <MedicalField label="Dieta especial" value={resumenDieta} />
        <MedicalField label="Preferencias alimentarias" value={resumenPreferencias} />
      </div>

      {expanded && (
        <div className="space-y-3 border-t border-orange-50 px-5 py-4">
          <NutritionSection title="Intolerancia alimentaria" icon={AlertTriangle} visible={tieneAlergias}>
            <MedicalField label="¿Tiene intolerancia?" value={nutricion.tiene_alergia_alimentaria} />
            <InfoField label="Cuál" value={nutricion.alimento_alergia} />
            <InfoField label="Indicaciones" value={nutricion.reaccion_alergia} />
          </NutritionSection>

          <NutritionSection title="Alimentos que evita" icon={UtensilsCrossed} visible={tieneEvita}>
            <MedicalField label="¿Evita algún alimento?" value={nutricion.evita_alimentos} />
            <InfoField label="Alimentos a evitar" value={nutricion.alimento_evitar} />
          </NutritionSection>

          <NutritionSection title="Dieta especial" icon={ClipboardList} visible={tieneDieta}>
            <MedicalField label="¿Sigue dieta especial?" value={nutricion.tiene_dieta_especial} />
            <InfoField label="Detalle de dieta" value={nutricion.especificar_dieta} />
          </NutritionSection>

          <NutritionSection title="Preferencias alimentarias" icon={Sparkles} visible={tienePreferencias}>
            <MedicalField
              label="¿Tiene preferencia alimentaria?"
              value={nutricion.tiene_preferencia_alimentaria}
            />
            <div className="sm:col-span-2">
              <InfoField label="Detalle" value={nutricion.detalle_preferencia_alimentaria} />
            </div>
            <InfoField label="Necesidades durante las comidas" value={nutricion.necesidades_comidas} />
          </NutritionSection>
        </div>
      )}
    </div>
  );
}

function UnavailableCard({ motivo }) {
  return (
    <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
      <p className="text-base font-medium text-gray-900">{motivo}</p>
    </div>
  );
}

function obtenerUbicacionActual() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Tu navegador no soporta geolocalización.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      (error) => {
        let mensaje = 'No se pudo obtener la ubicación.';

        if (error.code === 1) {
          mensaje = 'Permiso de ubicación denegado. Actívalo en tu navegador para continuar.';
        } else if (error.code === 2) {
          mensaje = 'La ubicación no está disponible en este momento.';
        } else if (error.code === 3) {
          mensaje = 'Tiempo agotado al obtener la ubicación. Intenta nuevamente.';
        }

        reject(new Error(mensaje));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}

function buildWhatsAppUbicacionUrl(telefonoWhatsapp, nombreAlumno, latitud, longitud) {
  const mapsUrl = `https://maps.google.com/maps?q=${latitud},${longitud}`;
  const mensaje =
    `Hola, soy ${nombreAlumno}. Necesito asistencia.\n` +
    `Esta es mi ubicación actual:\n${mapsUrl}`;

  return `https://wa.me/${telefonoWhatsapp}?text=${encodeURIComponent(mensaje)}`;
}

function AsistenciaModal({
  show,
  descripcion,
  error,
  enviando,
  onClose,
  onChangeDescripcion,
  onSubmit,
}) {
  return (
    <Modal show={show} onClose={onClose} maxWidth="md" closeable={!enviando}>
      <div className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-[#F2991A]">
            <ShieldPlus className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Solicitar asistencia</h3>
            <p className="text-sm text-gray-500">Reporta una emergencia o incidente</p>
          </div>
        </div>


        <textarea
          id="descripcion-asistencia"
          rows={4}
          maxLength={500}
          value={descripcion}
          onChange={(event) => onChangeDescripcion(event.target.value)}
          disabled={enviando}
          className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-orange-500 focus:ring-orange-500"
          placeholder="Ej. Me siento mal, me separé del grupo..."
        />
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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
            className="rounded-xl bg-[#F2991A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#d98612] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {enviando ? 'Registrando...' : 'Enviar solicitud'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Texto corto en el <option>; el textarea recibe el mensaje completo. */
function etiquetaOpcionItinerario(item) {
  const texto = String(item.mensaje || '').replace(/\s+/g, ' ').trim();
  const corto = texto.length > 80 ? `${texto.slice(0, 80)}…` : texto;

  return `${item.hora} — ${corto || 'Sin texto'}`;
}

function WhatsAppPadreModal({
  show,
  mensaje,
  urlMapa,
  itinerario,
  disponibles,
  error,
  enviando,
  onClose,
  onChangeMensaje,
  onChangeUrlMapa,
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
              <p className="text-sm text-gray-500">Se enviará con la plantilla de seguimiento y el enlace del mapa</p>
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
                  : 'Al elegir un mensaje se copia al recuadro; puedes editarlo antes de enviar.'}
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
            <textarea
              id="mensaje-whatsapp"
              rows={5}
              maxLength={500}
              value={mensaje}
              onChange={(event) => onChangeMensaje(event.target.value)}
              disabled={enviando}
              className="mt-2 block w-full rounded-xl border-gray-300 text-sm shadow-sm focus:border-green-600 focus:ring-green-600"
              placeholder="Escribe el mensaje o elige uno del itinerario..."
            />
            <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
              <span>Se enviará con plantilla de seguimiento</span>
              <span>{mensaje?.length || 0}/500</span>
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

export default function Show({
  disponible,
  autenticado = false,
  puede_ver_nutricion = false,
  puede_enviar_whatsapp = false,
  vinculacion_pendiente = false,
  token = null,
  ficha = null,
  motivo = null,
}) {
  const [enviandoUbicacion, setEnviandoUbicacion] = useState(false);
  const [solicitandoAsistencia, setSolicitandoAsistencia] = useState(false);
  const [modalAsistenciaAbierto, setModalAsistenciaAbierto] = useState(false);
  const [descripcionAsistencia, setDescripcionAsistencia] = useState('');
  const [errorAsistencia, setErrorAsistencia] = useState(null);

  const [modalWhatsappAbierto, setModalWhatsappAbierto] = useState(false);
  const [enviandoWhatsapp, setEnviandoWhatsapp] = useState(false);
  const [mensajeWhatsapp, setMensajeWhatsapp] = useState('');
  const [urlMapaWhatsapp, setUrlMapaWhatsapp] = useState('');
  const [errorWhatsapp, setErrorWhatsapp] = useState(null);

  const handleEnviarUbicacion = async () => {
    const viaje = ficha?.viaje;

    if (!viaje?.tc_puede_llamar || !viaje?.tc_telefono_whatsapp) {
      window.alert(
        viaje?.tc_telefono_error || 'No se puede contactar al coordinador por WhatsApp en este momento.'
      );
      return;
    }

    setEnviandoUbicacion(true);

    try {
      const { latitude, longitude } = await obtenerUbicacionActual();
      const whatsappUrl = buildWhatsAppUbicacionUrl(
        viaje.tc_telefono_whatsapp,
        ficha.nombre_completo,
        latitude,
        longitude
      );

      // Misma pestaña: evita abrir WhatsApp dos veces (nueva pestaña + actual)
      window.location.href = whatsappUrl;
    } catch (error) {
      window.alert(error.message || 'No se pudo enviar la ubicación.');
    } finally {
      setEnviandoUbicacion(false);
    }
  };

  const handleAbrirModalAsistencia = () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    setDescripcionAsistencia('');
    setErrorAsistencia(null);
    setModalAsistenciaAbierto(true);
  };

  const handleCerrarModalAsistencia = () => {
    if (solicitandoAsistencia) {
      return;
    }

    setModalAsistenciaAbierto(false);
    setDescripcionAsistencia('');
    setErrorAsistencia(null);
  };

  const handleEnviarSolicitudAsistencia = async () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    setSolicitandoAsistencia(true);
    setErrorAsistencia(null);

    try {
      const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
      const response = await fetch(route('ficha-publica.asistencia', token), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify({ descripcion: descripcionAsistencia.trim() }),
      });

      const data = await parseJsonResponse(response);

      if (!response.ok) {
        throw new Error(mensajeErrorApi(data, 'No se pudo registrar la solicitud.'));
      }

      setModalAsistenciaAbierto(false);
      setDescripcionAsistencia('');
      showToast(data.message || 'Tu solicitud de asistencia fue registrada.');
    } catch (error) {
      setErrorAsistencia(error.message || 'No se pudo registrar la solicitud de asistencia.');
    } finally {
      setSolicitandoAsistencia(false);
    }
  };

  const getDisponiblesWhatsapp = () => {
    const padre = ficha?.whatsapp?.padre;
    const emergencia = ficha?.whatsapp?.emergencia;

    return {
      padre: padre?.disponible
        ? { nombre: padre.nombre || 'Apoderado', telefono: padre.telefono_display }
        : null,
      emergencia: emergencia?.disponible
        ? { nombre: 'Emergencia', telefono: emergencia.telefono_display }
        : null,
    };
  };

  const handleAbrirModalWhatsapp = () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    const disponibles = getDisponiblesWhatsapp();
    const padreDisponible = Boolean(disponibles.padre);
    const emergenciaDisponible = Boolean(disponibles.emergencia);

    if (!padreDisponible && !emergenciaDisponible) {
      window.alert('No hay teléfonos registrados para enviar WhatsApp.');
      return;
    }

    setMensajeWhatsapp('');
    setUrlMapaWhatsapp(ficha?.itinerario?.url_mapa || '');
    setErrorWhatsapp(null);
    setModalWhatsappAbierto(true);
  };

  const handleCerrarModalWhatsapp = () => {
    if (enviandoWhatsapp) {
      return;
    }

    setModalWhatsappAbierto(false);
    setMensajeWhatsapp('');
    setUrlMapaWhatsapp('');
    setErrorWhatsapp(null);
  };

  const handleEnviarWhatsapp = async () => {
    if (!token) {
      window.alert('No se pudo identificar la pulsera.');
      return;
    }

    const mensaje = (mensajeWhatsapp || '').trim();
    const urlMapa = (urlMapaWhatsapp || '').trim();

    if (!mensaje) {
      setErrorWhatsapp('Escribe un mensaje para enviar.');
      return;
    }

    if (!urlMapa) {
      setErrorWhatsapp('Pega el enlace de seguimiento GPS de este subgrupo.');
      return;
    }

    setEnviandoWhatsapp(true);
    setErrorWhatsapp(null);

    try {
      const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
      const response = await fetch(route('ficha-publica.whatsapp', token), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-TOKEN': csrfToken,
        },
        body: JSON.stringify({ mensaje, url_mapa: urlMapa }),
      });

      const data = await parseJsonResponse(response);

      if (!response.ok) {
        throw new Error(mensajeErrorWhatsapp(response, data));
      }

      setModalWhatsappAbierto(false);
      setMensajeWhatsapp('');
      setUrlMapaWhatsapp('');
      showToast(data.message || 'Mensaje enviado por WhatsApp.');
    } catch (error) {
      setErrorWhatsapp(error.message || 'No se pudo enviar el mensaje por WhatsApp.');
    } finally {
      setEnviandoWhatsapp(false);
    }
  };

  const whatsappDisponibles = getDisponiblesWhatsapp();
  const whatsappTieneDestinos = Boolean(whatsappDisponibles.padre || whatsappDisponibles.emergencia);

  return (
    <div className="min-h-screen bg-[#f3f6f8]">
      <Head title={disponible ? ficha?.nombre_completo : 'Ficha no disponible'} />

      <PublicHeader />
      <StatusBadge disponible={disponible} />

      <div className="mx-auto max-w-lg space-y-4 px-4 pb-8 sm:px-6">
        {disponible ? (
          <>
            <StudentCard ficha={ficha} autenticado={autenticado} />

            {vinculacion_pendiente && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-semibold">Vinculación familiar pendiente</p>
                <p className="mt-1">
                  La pulsera identifica al estudiante y su viaje. Los contactos y las fichas
                  médicas estarán disponibles cuando el apoderado complete la vinculación.
                </p>
              </div>
            )}

            {/* Sin sesión no se muestra nada de salud (tampoco un aviso). */}
            {autenticado && !vinculacion_pendiente && <MedicalCard salud={ficha.salud} />}

            {/* Solo admin y doctores ven la ficha nutricional. */}
            {puede_ver_nutricion && !vinculacion_pendiente && <NutritionCard nutricion={ficha.nutricion} />}

            <div className="space-y-3 pt-1">
              <ActionButton
                color="green"
                icon={Phone}
                title="Llamar al coordinador 24/7"
                subtitle={
                  ficha.viaje?.tc_puede_llamar
                    ? 'Respuesta inmediata'
                    : ficha.viaje?.tc_telefono_error || 'Número no disponible'
                }
                href={
                  ficha.viaje?.tc_puede_llamar
                    ? `tel:${ficha.viaje.tc_telefono_llamar}`
                    : undefined
                }
                onClick={
                  ficha.viaje?.tc_puede_llamar
                    ? undefined
                    : () =>
                        window.alert(
                          ficha.viaje?.tc_telefono_error ||
                            'No se puede llamar al coordinador en este momento.'
                        )
                }
              />
              <ActionButton
                color="blue"
                icon={MapPin}
                title="Enviar mi ubicación"
                subtitle={
                  enviandoUbicacion
                    ? 'Obteniendo ubicación...'
                    : ficha.viaje?.tc_puede_llamar
                      ? 'Para que el coordinador pueda ayudarte'
                      : ficha.viaje?.tc_telefono_error || 'WhatsApp no disponible'
                }
                onClick={handleEnviarUbicacion}
                disabled={enviandoUbicacion}
              />
              {!vinculacion_pendiente && (
                <ActionButton
                  color="orange"
                  icon={ShieldPlus}
                  title="Solicitar asistencia"
                  subtitle={
                    solicitandoAsistencia
                      ? 'Registrando solicitud...'
                      : 'Reporta una emergencia o incidente'
                  }
                  onClick={handleAbrirModalAsistencia}
                  disabled={solicitandoAsistencia}
                />
              )}
              {puede_enviar_whatsapp && !vinculacion_pendiente && (
                <ActionButton
                  color="green"
                  icon={MessageCircle}
                  title="Enviar WhatsApp a Apoderado"
                  subtitle={whatsappTieneDestinos ? 'Padre y contacto de emergencia' : 'No hay teléfonos registrados'}
                  onClick={handleAbrirModalWhatsapp}
                  disabled={enviandoWhatsapp || !whatsappTieneDestinos}
                />
              )}
            </div>

            {!vinculacion_pendiente && (
              <AsistenciaModal
                show={modalAsistenciaAbierto}
                descripcion={descripcionAsistencia}
                error={errorAsistencia}
                enviando={solicitandoAsistencia}
                onClose={handleCerrarModalAsistencia}
                onChangeDescripcion={setDescripcionAsistencia}
                onSubmit={handleEnviarSolicitudAsistencia}
              />
            )}

            {puede_enviar_whatsapp && !vinculacion_pendiente && (
              <WhatsAppPadreModal
                show={modalWhatsappAbierto}
                mensaje={mensajeWhatsapp}
                urlMapa={urlMapaWhatsapp}
                itinerario={ficha?.itinerario}
                disponibles={whatsappDisponibles}
                error={errorWhatsapp}
                enviando={enviandoWhatsapp}
                onClose={handleCerrarModalWhatsapp}
                onChangeMensaje={setMensajeWhatsapp}
                onChangeUrlMapa={setUrlMapaWhatsapp}
                onSubmit={handleEnviarWhatsapp}
              />
            )}

            

            <div className="flex items-start gap-3 rounded-2xl bg-[#e8eef5] px-4 py-4 text-sm text-gray-700">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#0061D5]" strokeWidth={1.75} />
              <p>
                Esta información es solo para asistencia y emergencia.
              </p>
            </div>

            <p className="pt-2 text-center text-xs text-gray-400">
              Powered by Siempre Conectados – Viajes Roxana
            </p>
          </>
        ) : (
          <UnavailableCard motivo={motivo} />
        )}
      </div>
    </div>
  );
}
