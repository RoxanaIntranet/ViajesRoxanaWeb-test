import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Calendar,
  ClipboardList,
  CloudSun,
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
  Shirt,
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
  { name: 'CloudSun', label: 'Clima', Icon: CloudSun },
  { name: 'Shirt', label: 'Ropa', Icon: Shirt },
];

export const DEFAULT_DOCUMENTO_ICONO = 'FileText';

export const DOCUMENTO_ICONO_NAMES = DOCUMENTO_ICONOS.map((item) => item.name);

export function getDocumentoIcon(name) {
  return DOCUMENTO_ICONOS.find((item) => item.name === name)?.Icon ?? FileText;
}

export function isPdfFile(file) {
  if (!file || typeof file.name !== 'string') {
    return false;
  }

  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function emptyDocumento() {
  return {
    titulo: '',
    icono: DEFAULT_DOCUMENTO_ICONO,
    archivo: null,
    path: '',
    nombre_original: '',
  };
}

export function nombreDocumento(doc) {
  if (doc?.archivo?.name) {
    return doc.archivo.name;
  }

  if (doc?.nombre_original) {
    return doc.nombre_original;
  }

  const path = doc?.path || '';
  return path.split('/').pop() || '';
}

export function normalizeDocumentos(documentos = []) {
  return documentos.map((doc) => ({
    titulo: doc.titulo || '',
    icono: DOCUMENTO_ICONO_NAMES.includes(doc.icono) ? doc.icono : DEFAULT_DOCUMENTO_ICONO,
    archivo: null,
    path: doc.path || '',
    nombre_original: doc.nombre_original || '',
  }));
}
