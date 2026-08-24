import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Calendar,
  ClipboardList,
  FileDown,
  FileText,
  HeartPulse,
  Hotel,
  IdCard,
  Luggage,
  MapPin,
  Navigation,
  Phone,
  Plane,
  Route,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';

/**
 * Catálogo de iconos Lucide para documentos del grupo.
 * Se guarda el `name` (string) en documentos_links[].icono y en otras
 * pantallas se recupera el componente con getDocumentoIcon(name).
 */
export const DOCUMENTO_ICONOS = [
  { name: 'FileText', label: 'Documento', Icon: FileText },
  { name: 'FileDown', label: 'Descarga', Icon: FileDown },
  { name: 'ClipboardList', label: 'Formulario', Icon: ClipboardList },
  { name: 'Luggage', label: 'Equipaje', Icon: Luggage },
  { name: 'Briefcase', label: 'Maleta', Icon: Briefcase },
  { name: 'Route', label: 'Ruta', Icon: Route },
  { name: 'MapPin', label: 'Destino', Icon: MapPin },
  { name: 'Navigation', label: 'Itinerario', Icon: Navigation },
  { name: 'Plane', label: 'Vuelo', Icon: Plane },
  { name: 'ShieldCheck', label: 'Seguridad', Icon: ShieldCheck },
  { name: 'HeartPulse', label: 'Salud', Icon: HeartPulse },
  { name: 'IdCard', label: 'Identificación', Icon: IdCard },
  { name: 'BookOpen', label: 'Guía', Icon: BookOpen },
  { name: 'Calendar', label: 'Calendario', Icon: Calendar },
  { name: 'Hotel', label: 'Hospedaje', Icon: Hotel },
  { name: 'Ticket', label: 'Ticket', Icon: Ticket },
  { name: 'Users', label: 'Grupo', Icon: Users },
  { name: 'Phone', label: 'Contacto', Icon: Phone },
  { name: 'Wallet', label: 'Pagos', Icon: Wallet },
  { name: 'AlertTriangle', label: 'Importante', Icon: AlertTriangle },
];

export const DEFAULT_DOCUMENTO_ICONO = 'FileText';

export const DOCUMENTO_ICONO_NAMES = DOCUMENTO_ICONOS.map((item) => item.name);

export function getDocumentoIcon(name) {
  return DOCUMENTO_ICONOS.find((item) => item.name === name)?.Icon ?? FileText;
}

/**
 * Solo acepta http(s) cuya ruta termine en .pdf (ignora query string y hash).
 * Así un enlace como .../archivo.pdf?token=abc es válido.
 */
export function isPdfUrl(value) {
  if (!value || typeof value !== 'string') {
    return false;
  }

  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }

    return url.pathname.toLowerCase().endsWith('.pdf');
  } catch {
    return false;
  }
}

export function emptyDocumento() {
  return {
    titulo: '',
    url: '',
    icono: DEFAULT_DOCUMENTO_ICONO,
  };
}

export function normalizeDocumentos(documentos = []) {
  return documentos.map((doc) => ({
    titulo: doc.titulo || '',
    url: doc.url || '',
    icono: DOCUMENTO_ICONO_NAMES.includes(doc.icono) ? doc.icono : DEFAULT_DOCUMENTO_ICONO,
  }));
}
