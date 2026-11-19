import React, { useEffect, useRef, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Card from '@/Components/Card';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { showConfirm, showDelete, showError, showSuccess } from '../../utils/swal';
import { etiquetaTipoMaleta } from '@/utils/tipoMaleta';
import PulseraFormModal, { destinoLabels, estadoLabels } from './PulseraFormModal';
import { CheckInRow } from '../CheckIn/Index';

function playNfcSuccessTone() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.16);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.16);
    oscillator.addEventListener('ended', () => context.close());
  } catch {
    // La confirmación visual permanece disponible si el navegador bloquea el audio.
  }
}

function pageLabel(label) {
  return label
    .replace(/<[^>]+>/g, '')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&nbsp;/g, ' ')
    .replace('Previous', 'Anterior')
    .replace('Next', 'Siguiente')
    .trim();
}

function buildIndexQuery({
  search = '',
  estado = '',
  tipo = '',
  grupo_id = '',
  subgrupo_id = '',
  assign = '',
  assign_search = '',
} = {}) {
  const query = {};
  if (search) query.search = search;
  if (estado) query.estado = estado;
  if (tipo) query.tipo = tipo;
  if (grupo_id) query.grupo_id = grupo_id;
  if (subgrupo_id) query.subgrupo_id = subgrupo_id;
  if (assign) query.assign = assign;
  if (assign_search) query.assign_search = assign_search;
  return query;
}

const filterSelectClass =
  'w-full px-4 py-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 disabled:bg-gray-50 disabled:text-gray-400';

function inscripcionVisible(inscripciones, filters) {
  if (!inscripciones?.length) return null;

  if (filters.subgrupo_id) {
    const porSubgrupo = inscripciones.find(
      (item) => String(item.subgrupo_id) === String(filters.subgrupo_id)
    );
    if (porSubgrupo) return porSubgrupo;
  }

  if (filters.grupo_id) {
    const porGrupo = inscripciones.find(
      (item) => String(item.grupo_id) === String(filters.grupo_id)
    );
    if (porGrupo) return porGrupo;
  }

  return inscripciones[0];
}

function grupoSubgrupoDe(pulsera, filters) {
  if (pulsera.participante) {
    return {
      grupo: pulsera.participante.grupo?.nombre || null,
      subgrupo: pulsera.participante.subgrupo?.nombre || null,
    };
  }

  const hijo = pulsera.hijo || pulsera.equipaje?.hijo;
  const inscripcion = inscripcionVisible(hijo?.inscripciones, filters);

  return {
    grupo: inscripcion?.grupo?.nombre || null,
    subgrupo: inscripcion?.subgrupo?.nombre || null,
  };
}

function GrupoSubgrupo({ pulsera, filters }) {
  const { grupo, subgrupo } = grupoSubgrupoDe(pulsera, filters);

  if (!grupo && !subgrupo) {
    return <span className="inline-flex rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">Sin grupo</span>;
  }

  return (
    <div className="space-y-1">
      <div className="text-sm font-semibold leading-5 text-gray-900">{grupo || 'Sin grupo'}</div>
      <div className="text-xs leading-4 text-gray-500">{subgrupo || 'Sin subgrupo'}</div>
    </div>
  );
}

function estadoBadgeClass(estado) {
  const classes = {
    1: 'bg-green-100 text-green-800 border-green-200',
    2: 'bg-blue-100 text-blue-800 border-blue-200',
    3: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    4: 'bg-red-100 text-red-800 border-red-200',
    5: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  return classes[estado] || 'bg-gray-100 text-gray-800 border-gray-200';
}

function EstadoBadge({ estado }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${estadoBadgeClass(estado)}`}>
      {estadoLabels[estado] || 'Sin estado'}
    </span>
  );
}

function PulseraActionsMenu({ onCopy, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const runAction = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold shadow-sm transition-all duration-200 ${open ? 'border-red-200 bg-red-50 text-red-700 ring-2 ring-red-100' : 'border-gray-200 bg-white text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700'}`}
      >
        Acciones
        <svg className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m19 9-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-gray-100 bg-white p-1.5 text-left shadow-xl shadow-gray-200/70">
          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onCopy)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-950"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gray-100 text-gray-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </span>
            Copiar URL
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onEdit)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </span>
            Editar pulsera
          </button>
          <div className="my-1 border-t border-gray-100" />
          <button
            type="button"
            role="menuitem"
            onClick={() => runAction(onDelete)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-red-50 text-red-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </span>
            Eliminar pulsera
          </button>
        </div>
      )}
    </div>
  );
}

function TokenPreview({ token }) {
  const value = token || '—';
  const isShortened = value.length > 22;
  const preview = isShortened ? `${value.slice(0, 10)}…${value.slice(-8)}` : value;

  return (
    <span
      className="group relative inline-flex max-w-full rounded-md outline-none focus:ring-2 focus:ring-red-200"
      tabIndex={isShortened ? 0 : undefined}
      aria-label={isShortened ? `Token completo: ${value}` : undefined}
    >
      <span className="max-w-full truncate rounded-lg bg-gray-50 px-2.5 py-1.5 font-mono text-xs font-medium text-gray-700 ring-1 ring-gray-200">
        {preview}
      </span>
      {isShortened && (
        <span
          role="tooltip"
          className="pointer-events-none invisible absolute left-0 top-full z-40 mt-2 w-max max-w-[min(28rem,80vw)] break-all rounded-lg bg-gray-950 px-3 py-2 font-mono text-[11px] leading-5 text-white opacity-0 shadow-xl transition-all group-hover:visible group-hover:opacity-100 group-focus:visible group-focus:opacity-100"
        >
          {value}
          <span className="absolute -top-1 left-4 h-2 w-2 rotate-45 bg-gray-950" />
        </span>
      )}
    </span>
  );
}

function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function destinoAsignadoLabel(pulsera) {
  if (Number(pulsera.tipo) === 2) {
    const alumno = pulsera.hijo?.nombres
      || pulsera.participante?.nombres
      || pulsera.equipaje?.hijo?.nombres;

    if (pulsera.equipaje?.num_etiqueta) {
      return alumno ? `${alumno} · ${pulsera.equipaje.num_etiqueta}` : `Etiqueta ${pulsera.equipaje.num_etiqueta}`;
    }

    if (pulsera.equipaje?.tip_maleta) {
      const tipo = etiquetaTipoMaleta(pulsera.equipaje.tip_maleta, pulsera.equipaje.peso_kg);
      return alumno ? `${alumno} · ${tipo}` : tipo;
    }

    return alumno || 'Sin asignar';
  }

  if (pulsera.hijo) return pulsera.hijo.nombres;
  if (pulsera.participante) return pulsera.participante.nombres;
  return 'Sin asignar';
}

function destinoAsignadoDetalle(pulsera) {
  if (Number(pulsera.tipo) === 2) {
    const partes = [];

    if (pulsera.participante) {
      if (pulsera.participante.doc_numero) partes.push(pulsera.participante.doc_numero);
      partes.push('Pendiente de vinculación');
    } else {
      const hijo = pulsera.hijo || pulsera.equipaje?.hijo;
      if (hijo?.doc_numero) partes.push(hijo.doc_numero);
      if (hijo?.user?.name) partes.push(`Apoderado: ${hijo.user.name}`);
    }

    if (!pulsera.equipaje) partes.push('Ficha de maleta pendiente');

    return partes.join(' · ') || null;
  }

  if (pulsera.participante) {
    const partes = [];
    if (pulsera.participante.doc_numero) partes.push(pulsera.participante.doc_numero);
    if (pulsera.participante.grupo?.nombre) partes.push(`Grupo: ${pulsera.participante.grupo.nombre}`);
    if (pulsera.participante.subgrupo?.nombre) partes.push(`Subgrupo: ${pulsera.participante.subgrupo.nombre}`);
    partes.push('Pendiente de vinculación');
    return partes.join(' · ');
  }

  if (!pulsera.hijo) return null;
  const partes = [];
  if (pulsera.hijo.doc_numero) partes.push(pulsera.hijo.doc_numero);
  if (pulsera.hijo.user?.name) partes.push(`Apoderado: ${pulsera.hijo.user.name}`);
  return partes.join(' · ') || null;
}

function DestinoAsignado({ pulsera }) {
  const label = destinoAsignadoLabel(pulsera);
  const detail = destinoAsignadoDetalle(pulsera);
  const assigned = label !== 'Sin asignar';
  const isLuggage = Number(pulsera.tipo) === 2;

  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${assigned ? 'bg-red-50 text-red-600 ring-1 ring-red-100' : 'bg-amber-50 text-amber-600 ring-1 ring-amber-100'}`}>
        {isLuggage ? (
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2m-9 0h10a2 2 0 012 2v10a2 2 0 01-2 2H7a2 2 0 01-2-2V9a2 2 0 012-2zm2 0v14m6-14v14" />
          </svg>
        ) : (
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.1a7.5 7.5 0 0115 0A17.9 17.9 0 0112 21.75a17.9 17.9 0 01-7.5-1.65z" />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${assigned ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
          {destinoLabels[pulsera.tipo] || 'Destino'}
        </span>
        <div className={`mt-1 break-words text-sm font-semibold leading-5 ${assigned ? 'text-gray-900' : 'text-amber-700'}`}>
          {label}
        </div>
        {detail && <div className="mt-1 break-words text-xs leading-4 text-gray-500">{detail}</div>}
      </div>
    </div>
  );
}

function publicUrl(pulsera) {
  return pulsera.url_publica;
}

async function copyPublicUrl(url) {
  try {
    await navigator.clipboard.writeText(url);
    showSuccess('URL copiada', 'La URL pública de la pulsera fue copiada al portapapeles.');
  } catch {
    showError('Error', 'No se pudo copiar la URL.');
  }
}

export default function Index({
  pulseras,
  writerQueue = [],
  filters,
  grupos = [],
  subgrupos = [],
  asignadasCount = 0,
  hijos,
  participantes,
  equipajes,
  checkIn = {},
}) {
  const [search, setSearch] = useState(filters.search || '');
  const [estado, setEstado] = useState(filters.estado ? String(filters.estado) : '');
  const [tipo, setTipo] = useState(filters.tipo ? String(filters.tipo) : '');
  const [grupoId, setGrupoId] = useState(filters.grupo_id ? String(filters.grupo_id) : '');
  const [subgrupoId, setSubgrupoId] = useState(filters.subgrupo_id ? String(filters.subgrupo_id) : '');
  const [showPulseraModal, setShowPulseraModal] = useState(false);
  const [showAssignmentPanel, setShowAssignmentPanel] = useState(Boolean(checkIn.open));
  const [assignmentSearch, setAssignmentSearch] = useState(checkIn.search || '');
  const [selectedPulsera, setSelectedPulsera] = useState(null);
  const [writingNfcToken, setWritingNfcToken] = useState(null);
  const [showBulkWriter, setShowBulkWriter] = useState(false);
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [readerState, setReaderState] = useState('idle');
  const [readerError, setReaderError] = useState('');
  const [bulkAttempt, setBulkAttempt] = useState(0);
  const bulkAbortControllerRef = useRef(null);
  const bulkPauseTimerRef = useRef(null);
  const hasFilters = Boolean(
    filters.search || filters.estado || filters.tipo || filters.grupo_id || filters.subgrupo_id
  );
  const subgruposDelGrupo = subgrupos.filter(
    (subgrupo) => String(subgrupo.grupo_id) === String(grupoId)
  );
  const exportHref = route('Fichas-nfc.export', buildIndexQuery({
    search: filters.search || '',
    estado: filters.estado || '',
    tipo: filters.tipo || '',
    grupo_id: filters.grupo_id || '',
    subgrupo_id: filters.subgrupo_id || '',
  }));
  const currentBulkItem = queue[currentIndex] || null;

  const applyFilters = (next = {}) => {
    router.get(route('Fichas-nfc.index'), buildIndexQuery({
      search,
      estado,
      tipo,
      grupo_id: grupoId,
      subgrupo_id: subgrupoId,
      assign: showAssignmentPanel ? '1' : '',
      assign_search: showAssignmentPanel ? assignmentSearch.trim() : '',
      ...next,
    }), {
      preserveState: true,
      replace: true,
    });
  };

  const submitAssignmentSearch = (event) => {
    event.preventDefault();
    const term = assignmentSearch.trim();

    router.get(route('Fichas-nfc.index'), buildIndexQuery({
      search: filters.search || '',
      estado: filters.estado || '',
      tipo: filters.tipo || '',
      grupo_id: filters.grupo_id || '',
      subgrupo_id: filters.subgrupo_id || '',
      assign: '1',
      assign_search: term,
    }), {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    });
  };

  const closeAssignmentPanel = () => {
    setShowAssignmentPanel(false);
    setAssignmentSearch('');
    router.get(route('Fichas-nfc.index'), buildIndexQuery({
      search: filters.search || '',
      estado: filters.estado || '',
      tipo: filters.tipo || '',
      grupo_id: filters.grupo_id || '',
      subgrupo_id: filters.subgrupo_id || '',
    }), {
      preserveState: true,
      preserveScroll: true,
      replace: true,
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    applyFilters();
  };

  const handleEstadoChange = (value) => {
    setEstado(value);
    applyFilters({ estado: value });
  };

  const handleTipoChange = (value) => {
    setTipo(value);
    applyFilters({ tipo: value });
  };

  const handleGrupoChange = (value) => {
    setGrupoId(value);
    setSubgrupoId('');
    applyFilters({ grupo_id: value, subgrupo_id: '' });
  };

  const handleSubgrupoChange = (value) => {
    setSubgrupoId(value);
    applyFilters({ subgrupo_id: value });
  };

  const clearFilters = () => {
    setSearch('');
    setEstado('');
    setTipo('');
    setGrupoId('');
    setSubgrupoId('');
    applyFilters({
      search: '',
      estado: '',
      tipo: '',
      grupo_id: '',
      subgrupo_id: '',
    });
  };

  const confirmLiberarAsignadas = async () => {
    if (!asignadasCount) {
      showError('Sin pulseras asignadas', 'No hay fichas NFC en estado Asignada para liberar.');
      return;
    }

    const result = await showConfirm(
      '¿Liberar todas las pulseras asignadas?',
      `Se quitará el destino de ${asignadasCount} ficha${asignadasCount === 1 ? '' : 's'} en estado Asignada. Quedarán disponibles y sin alumno ni maleta. Perdidas, bloqueadas o dañadas no se modifican.`,
      'Sí, liberar',
      'Cancelar'
    );

    if (!result.isConfirmed) {
      return;
    }

    router.post(route('Fichas-nfc.liberar-asignadas'), {}, {
      preserveScroll: true,
      onSuccess: (page) => {
        showSuccess(
          'Pulseras liberadas',
          page.props.flash?.success || 'Las fichas asignadas quedaron disponibles y sin destino.'
        );
      },
      onError: () => showError('Error', 'No se pudo liberar las pulseras NFC.'),
    });
  };
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsImporting(true);

    router.post(route('importar.alumnos'), {
      archivo: file,
      grupo_id: grupoId // Usamos el grupoId seleccionado en los filtros de esta vista
    }, {
      forceFormData: true,
      preserveScroll: true,
      onSuccess: () => {
        showSuccess('¡Éxito!', 'Los alumnos del Excel han sido preinscritos al grupo.');
      },
      onError: (errors) => {
        showError('Error de validación', errors.archivo || 'Verifica que el Excel tenga el formato correcto.');
      },
      onFinish: () => {
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    });
  };
  const confirmDelete = async (pulsera) => {
    const result = await showDelete(
      `¿Eliminar la pulsera "${pulsera.nombre}"?`,
      'Esta acción no se puede deshacer.'
    );

    if (result.isConfirmed) {
      router.delete(route('Fichas-nfc.destroy', pulsera.id), {
        preserveScroll: true,
        onSuccess: () => showSuccess('Pulsera eliminada', 'La ficha NFC fue eliminada exitosamente.'),
        onError: () => showError('Error', 'No se pudo eliminar la ficha NFC.'),
      });
    }
  };

  const openCreateModal = () => {
    setSelectedPulsera(null);
    setShowPulseraModal(true);
  };

  const openEditModal = (pulsera) => {
    setSelectedPulsera(pulsera);
    setShowPulseraModal(true);
  };

  const closePulseraModal = () => {
    setShowPulseraModal(false);
    setSelectedPulsera(null);
  };

  const grabarPulseraNFC = async (token) => {
    const pulsera = pulseras.data.find(item => item.token === token);
    const url = pulsera?.url_publica;
    if (!url) { showError('URL no disponible', 'Actualiza la página antes de grabar.'); return; }

    if (!('NDEFReader' in window)) {
      showError(
        'Grabación NFC no compatible',
        `Este navegador o dispositivo no permite grabar NFC. Puede usar una aplicación externa como NFC Tools para escribir esta URL: ${url}`
      );
      return;
    }

    setWritingNfcToken(token);

    try {
      const ndef = new window.NDEFReader();

      await ndef.write({
        records: [
          {
            recordType: 'url',
            data: url,
          },
        ],
      });

      showSuccess('Pulsera grabada', 'La URL fue escrita correctamente en el chip NFC.');
    } catch (error) {
      if (error?.name === 'AbortError') {
        showError('Grabación cancelada', 'No se realizó ningún cambio en la pulsera NFC.');
      } else if (error?.name === 'NotAllowedError') {
        showError(
          'Permiso NFC denegado',
          'Autorice el uso de NFC en el navegador e inténtelo nuevamente.'
        );
      } else {
        showError(
          'No se pudo grabar la pulsera',
          error?.message || 'Mantenga la pulsera cerca del dispositivo e inténtelo nuevamente.'
        );
      }
    } finally {
      setWritingNfcToken(null);
    }
  };

  const stopBulkWriter = () => {
    bulkAbortControllerRef.current?.abort();
    bulkAbortControllerRef.current = null;

    if (bulkPauseTimerRef.current) {
      window.clearTimeout(bulkPauseTimerRef.current);
      bulkPauseTimerRef.current = null;
    }

    setShowBulkWriter(false);
    setReaderState('idle');
    setReaderError('');
    setQueue([]);
    setCurrentIndex(0);
  };

  const startBulkWriter = () => {
    if (!writerQueue.length) {
      showError(
        'Sin pulseras para grabar',
        'No hay fichas NFC asignadas que coincidan con los filtros actuales.'
      );
      return;
    }

    if (!('NDEFReader' in window)) {
      const firstUrl = writerQueue[0].url_publica;
      showError(
        'Grabación NFC no compatible',
        `Este navegador o dispositivo no permite grabar NFC. Puede usar NFC Tools para escribir manualmente las URLs. Primera URL: ${firstUrl}`
      );
      return;
    }

    setQueue(writerQueue);
    setCurrentIndex(0);
    setReaderState('waiting');
    setReaderError('');
    setBulkAttempt(0);
    setShowBulkWriter(true);
  };

  useEffect(() => {
    if (!showBulkWriter || !queue.length) return undefined;

    if (currentIndex >= queue.length) {
      setReaderState('completed');
      bulkAbortControllerRef.current = null;
      return undefined;
    }

    const item = queue[currentIndex];
    const controller = new AbortController();
    let active = true;

    bulkAbortControllerRef.current = controller;
    setReaderState('waiting');
    setReaderError('');

    const writeCurrentBracelet = async () => {
      try {
        const ndef = new window.NDEFReader();
        const url = item.url_publica;
        if (!url) throw new Error('La pulsera no tiene una URL configurada.');

        await ndef.write({
          records: [{ recordType: 'url', data: url }],
        }, {
          signal: controller.signal,
        });

        if (!active || controller.signal.aborted) return;

        playNfcSuccessTone();
        setReaderState('success');

        bulkPauseTimerRef.current = window.setTimeout(() => {
          if (active && !controller.signal.aborted) {
            setCurrentIndex((index) => index + 1);
          }
        }, 1000);
      } catch (error) {
        if (!active || controller.signal.aborted || error?.name === 'AbortError') return;

        const message = error?.name === 'NotAllowedError'
          ? 'El permiso NFC fue denegado. Autorícelo para continuar.'
          : error?.message || 'No se pudo escribir la pulsera. Retírela y vuelva a intentarlo.';

        setReaderError(message);
        setReaderState('error');
      }
    };

    writeCurrentBracelet();

    return () => {
      active = false;
      controller.abort();
      if (bulkAbortControllerRef.current === controller) {
        bulkAbortControllerRef.current = null;
      }
      if (bulkPauseTimerRef.current) {
        window.clearTimeout(bulkPauseTimerRef.current);
        bulkPauseTimerRef.current = null;
      }
    };
  }, [showBulkWriter, queue, currentIndex, bulkAttempt]);

  return (
    <AuthenticatedLayout>
      <Head title="Pulseras NFC" />

      <div className="px-3 sm:px-4 md:px-5 py-5 sm:py-6">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="mb-4 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-xl font-bold text-red-600 sm:text-2xl">Gestión de Fichas NFC</h2>
              <p className="mt-1 text-sm text-slate-500">Administra, asigna y graba las fichas desde una sola pantalla.</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 xl:w-auto xl:grid-cols-4">
              <SecondaryButton
                type="button"
                onClick={confirmLiberarAsignadas}
                disabled={!asignadasCount}
                className="h-12 w-full justify-center px-3 text-center text-[11px] leading-4 xl:w-40"
              >
                Liberar asignadas{asignadasCount ? ` (${asignadasCount})` : ''}
              </SecondaryButton>
              <SecondaryButton
                type="button"
                onClick={startBulkWriter}
                disabled={!writerQueue.length}
                className="h-12 w-full justify-center border-red-300 px-3 text-center text-[11px] leading-4 text-red-700 hover:bg-red-50 xl:w-40"
              >
                Grabación masiva{writerQueue.length ? ` (${writerQueue.length})` : ''}
              </SecondaryButton>
              <a
                href={exportHref}
                className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-3 text-center text-[11px] font-semibold uppercase leading-4 tracking-widest text-gray-700 shadow-sm transition duration-150 ease-in-out hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-300 focus:ring-offset-2 xl:w-40"
              >
                Exportar Excel
              </a>
              <PrimaryButton
                type="button"
                onClick={openCreateModal}
                className="h-12 w-full justify-center gap-2 bg-red-600 px-3 text-center text-[11px] leading-4 hover:bg-red-700 focus:ring-red-500 xl:w-40"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Registrar Pulseras
              </PrimaryButton>
            </div>
          </div>

          <button
            type="button"
            onClick={() => showAssignmentPanel ? closeAssignmentPanel() : setShowAssignmentPanel(true)}
            className={`mb-4 flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition ${showAssignmentPanel ? 'border-red-200 bg-red-50 text-[#9f2228]' : 'border-slate-200 bg-white text-slate-700 hover:border-red-200 hover:bg-red-50/50'}`}
            aria-expanded={showAssignmentPanel}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${showAssignmentPanel ? 'bg-white text-[#b9272d]' : 'bg-red-50 text-[#b9272d]'}`}>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M9 20H4v-2a3 3 0 015.356-1.857M15 7a3 3 0 11-6 0 3 3 0 016 0zm4 5v6m3-3h-6" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold">{showAssignmentPanel ? 'Ocultar asignación de alumnos' : 'Asignar alumnos a subgrupos y fichas NFC'}</span>
                <span className="mt-0.5 block text-xs font-normal text-slate-500">Busca por nombre o DNI y completa la asignación aquí mismo.</span>
              </span>
            </span>
            <svg className={`h-5 w-5 shrink-0 transition-transform ${showAssignmentPanel ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m19 9-7 7-7-7" />
            </svg>
          </button>

          {showAssignmentPanel && (
            <section className="mb-6 rounded-2xl border border-red-100 bg-white shadow-[0_12px_32px_rgba(85,25,28,0.09)]" aria-labelledby="assignment-panel-title">
              <div className="flex flex-col gap-3 overflow-hidden rounded-t-2xl border-b border-red-100 bg-gradient-to-r from-red-50 to-orange-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b9272d]">Asignación rápida</p>
                  <h3 id="assignment-panel-title" className="mt-1 text-lg font-bold text-slate-900">Alumno, subgrupo y fichas NFC</h3>
                  <p className="mt-1 text-sm text-slate-500">Busca una persona y completa toda la asignación sin salir del inventario.</p>
                </div>
                <button
                  type="button"
                  onClick={closeAssignmentPanel}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center self-end rounded-xl border border-red-100 bg-white text-slate-500 transition hover:bg-red-50 hover:text-[#b9272d] sm:self-auto"
                  aria-label="Cerrar asignación"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                <form onSubmit={submitAssignmentSearch} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 flex-1">
                    <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
                    </svg>
                    <TextInput
                      value={assignmentSearch}
                      onChange={(event) => setAssignmentSearch(event.target.value)}
                      placeholder="Buscar por DNI o nombre del alumno"
                      className="w-full !rounded-xl !py-2.5 !pl-10 !pr-3 text-sm"
                      autoFocus
                    />
                  </div>
                  <PrimaryButton type="submit" className="w-full justify-center bg-[#b9272d] px-5 py-2.5 hover:bg-[#8f252a] sm:w-auto">
                    Buscar alumno
                  </PrimaryButton>
                </form>

                {!checkIn.search && (
                  <div className="rounded-xl border border-dashed border-red-200 bg-red-50/30 px-5 py-7 text-center">
                    <p className="font-semibold text-slate-800">Empieza buscando al alumno</p>
                    <p className="mt-1 text-sm text-slate-500">Luego podrás elegir subgrupo, pulsera personal y etiqueta de maleta.</p>
                  </div>
                )}

                {checkIn.search && (checkIn.participantes || []).length === 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-5 text-center text-sm text-amber-800">
                    No se encontraron participantes con “{checkIn.search}”. Prueba con otro nombre o DNI.
                  </div>
                )}

                {(checkIn.participantes || []).map((participante) => (
                  <CheckInRow
                    key={participante.id}
                    participante={participante}
                    subgrupos={checkIn.subgrupos || []}
                    pulserasDisponibles={checkIn.pulserasDisponibles || []}
                    pulserasMaletaDisponibles={checkIn.pulserasMaletaDisponibles || []}
                  />
                ))}
              </div>
            </section>
          )}

          <Card padding="none" className="overflow-hidden">
            <div className="px-4 sm:px-5 md:px-8 py-5 sm:py-6 md:py-8">
              <div className="mb-5 sm:mb-8">
                <form onSubmit={handleSearch} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                    <TextInput
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por token, alumno, maleta o etiqueta..."
                      className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 placeholder-gray-400"
                    />
                    <div className="flex w-full sm:w-auto gap-2 sm:gap-3">
                      <PrimaryButton
                        type="submit"
                        className="flex-1 sm:flex-none gap-2 bg-red-600 hover:bg-red-700 focus:ring-red-500 px-4 sm:px-5 py-3"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        Buscar
                      </PrimaryButton>
                      {hasFilters && (
                        <SecondaryButton
                          type="button"
                          onClick={clearFilters}
                          className="flex-1 sm:flex-none gap-2 px-4 sm:px-5 py-3"
                        >
                          Limpiar
                        </SecondaryButton>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-gray-500">Destino</span>
                      <select
                        value={tipo}
                        onChange={(e) => handleTipoChange(e.target.value)}
                        aria-label="Filtrar por destino"
                        className={filterSelectClass}
                      >
                        <option value="">Alumno y maleta</option>
                        {Object.entries(destinoLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-gray-500">Estado</span>
                      <select
                        value={estado}
                        onChange={(e) => handleEstadoChange(e.target.value)}
                        aria-label="Filtrar por estado"
                        className={filterSelectClass}
                      >
                        <option value="">Todos los estados</option>
                        {Object.entries(estadoLabels).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-gray-500">Grupo</span>
                      <select
                        value={grupoId}
                        onChange={(e) => handleGrupoChange(e.target.value)}
                        aria-label="Filtrar por grupo"
                        className={filterSelectClass}
                      >
                        <option value="">Todos los grupos</option>
                        {grupos.map((grupo) => (
                          <option key={grupo.id} value={grupo.id}>
                            {grupo.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-gray-500">Subgrupo</span>
                      <select
                        value={subgrupoId}
                        onChange={(e) => handleSubgrupoChange(e.target.value)}
                        aria-label="Filtrar por subgrupo"
                        disabled={!grupoId}
                        className={filterSelectClass}
                      >
                        <option value="">{grupoId ? 'Todos los subgrupos' : 'Elige un grupo'}</option>
                        {subgruposDelGrupo.map((subgrupo) => (
                          <option key={subgrupo.id} value={subgrupo.id}>
                            {subgrupo.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </form>
              </div>
              <div className="lg:hidden">
                {pulseras.data.length > 0 ? (
                  <ul className="space-y-3">
                    {pulseras.data.map((pulsera) => (
                      <li key={pulsera.id}>
                        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-base font-semibold text-gray-900">{pulsera.nombre}</div>
                              <div className="mt-0.5 text-sm font-medium text-gray-600">ID {pulsera.id}</div>
                              <div className="mt-2"><TokenPreview token={pulsera.token} /></div>
                            </div>
                            <EstadoBadge estado={pulsera.estado} />
                          </div>

                          <div className="mt-4 grid grid-cols-1 gap-4 text-sm">
                            <DestinoAsignado pulsera={pulsera} />
                            <div className="rounded-xl bg-gray-50 p-3">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Grupo / Subgrupo</span>
                              <div className="mt-1"><GrupoSubgrupo pulsera={pulsera} filters={filters} /></div>
                            </div>
                            <div className="rounded-xl bg-gray-50 p-3">
                              <span className="block text-[11px] uppercase tracking-wide text-gray-500">Registrada</span>
                              <span className="mt-1 block font-semibold text-gray-900">{formatDate(pulsera.created_at)}</span>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
                            <button
                              type="button"
                              onClick={() => grabarPulseraNFC(pulsera.token)}
                              disabled={writingNfcToken !== null}
                              aria-busy={writingNfcToken === pulsera.token}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white shadow-sm shadow-red-200 transition-all hover:-translate-y-0.5 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              title="Grabar URL en la pulsera NFC"
                            >
                              <span>{writingNfcToken === pulsera.token ? 'Acerca...' : 'Grabar'}</span>
                              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                                <path strokeLinecap="round" d="M8.5 9.5a3.5 3.5 0 010 5M11.5 6.5a7.5 7.5 0 010 11M14.5 3.5a11.5 11.5 0 010 17" />
                              </svg>
                            </button>

                            <PulseraActionsMenu
                              onCopy={() => copyPublicUrl(publicUrl(pulsera))}
                              onEdit={() => openEditModal(pulsera)}
                              onDelete={() => confirmDelete(pulsera)}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-2 py-10 text-center text-gray-500">
                    <p className="text-base font-medium mb-1">
                      {hasFilters ? 'No se encontraron pulseras' : 'No hay pulseras registradas'}
                    </p>
                    <p className="text-sm">
                      {hasFilters ? 'Intente con otros filtros o términos de búsqueda.' : 'Comience creando su primera ficha NFC.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:block">
                <table className="w-full table-fixed divide-y divide-gray-200">
                  <colgroup>
                    <col className="w-[14%]" />
                    <col className="w-[17%]" />
                    <col className="w-[25%]" />
                    <col className="w-[15%]" />
                    <col className="w-[11%]" />
                    <col className="w-[18%]" />
                  </colgroup>
                  <thead className="bg-gradient-to-r from-gray-50 via-red-50/40 to-orange-50/50">
                    <tr>
                      <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">Tipo / registro</th>
                      <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">Token</th>
                      <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">Destino asignado</th>
                      <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">Grupo / Subgrupo</th>
                      <th className="px-4 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-600">Estado</th>
                      <th className="px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-gray-600">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {pulseras.data.length > 0 ? (
                      pulseras.data.map((pulsera) => (
                        <tr key={pulsera.id} className="transition-colors duration-150 hover:bg-red-50/30">
                          <td className="px-4 py-4 align-middle">
                            <div className="text-sm font-semibold text-gray-900">{pulsera.nombre}</div>
                            <div className="mt-1 text-xs font-medium text-gray-600">ID {pulsera.id}</div>
                            <div className="mt-1 text-xs text-gray-500">{formatDate(pulsera.created_at)}</div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <TokenPreview token={pulsera.token} />
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <DestinoAsignado pulsera={pulsera} />
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <GrupoSubgrupo pulsera={pulsera} filters={filters} />
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <EstadoBadge estado={pulsera.estado} />
                          </td>
                          <td className="px-4 py-4 align-middle text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => grabarPulseraNFC(pulsera.token)}
                                disabled={writingNfcToken !== null}
                                aria-busy={writingNfcToken === pulsera.token}
                                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 text-[11px] font-semibold text-white shadow-sm shadow-red-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                title="Grabar URL en la pulsera NFC"
                              >
                                <span>{writingNfcToken === pulsera.token ? 'Acerca...' : 'Grabar'}</span>
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                                  <path strokeLinecap="round" d="M8.5 9.5a3.5 3.5 0 010 5M11.5 6.5a7.5 7.5 0 010 11M14.5 3.5a11.5 11.5 0 010 17" />
                                </svg>
                              </button>

                              <PulseraActionsMenu
                                onCopy={() => copyPublicUrl(publicUrl(pulsera))}
                                onEdit={() => openEditModal(pulsera)}
                                onDelete={() => confirmDelete(pulsera)}
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="px-5 py-10 text-center text-gray-500">
                          No se encontraron pulseras NFC.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {pulseras.links.length > 3 && (
                <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-600">
                    Mostrando {pulseras.from} a {pulseras.to} de {pulseras.total} pulseras
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {pulseras.links.map((link, index) => (
                      <button
                        key={`${link.label}-${index}`}
                        type="button"
                        disabled={!link.url}
                        onClick={() => link.url && router.visit(link.url, { preserveState: true })}
                        className={`rounded-lg px-3 py-2 text-sm transition ${
                          link.active
                            ? 'bg-red-600 text-white'
                            : 'bg-white text-gray-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40'
                        }`}
                      >
                        {pageLabel(link.label)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal show={showBulkWriter} onClose={stopBulkWriter} maxWidth="lg">
        <div className="p-6 text-center sm:p-8">
          {readerState === 'completed' ? (
            <>
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-4xl text-emerald-600">
                ✓
              </div>
              <h2 className="mt-5 text-3xl font-bold text-gray-900">Grabación terminada</h2>
              <p className="mt-3 text-base text-gray-600">
                Se grabaron correctamente {queue.length} fichas NFC.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold uppercase tracking-widest text-red-600">
                Grabando ficha {currentIndex + 1} de {queue.length}
              </p>
              <p className="mt-2 text-sm font-semibold text-gray-500">
                {destinoLabels[currentBulkItem?.tipo] || 'Ficha NFC'}
              </p>
              <h2 className="mt-4 break-words text-3xl font-bold leading-tight text-gray-950 sm:text-4xl">
                {currentBulkItem?.alumno}
              </h2>

              <div className={`mx-auto mt-7 rounded-2xl border p-6 ${
                readerState === 'success'
                  ? 'border-emerald-200 bg-emerald-50'
                  : readerState === 'error'
                    ? 'border-red-200 bg-red-50'
                    : 'border-blue-200 bg-blue-50'
              }`}>
                {readerState === 'waiting' && (
                  <>
                    <div className="mx-auto h-12 w-12 animate-pulse rounded-full border-4 border-blue-500 border-t-transparent" />
                    <p className="mt-4 text-xl font-bold text-blue-900">Acerca la pulsera ahora...</p>
                    <p className="mt-2 text-sm text-blue-700">Manténgala junto al lector NFC hasta escuchar la confirmación.</p>
                  </>
                )}
                {readerState === 'success' && (
                  <>
                    <div className="text-4xl text-emerald-600">✓</div>
                    <p className="mt-2 text-xl font-bold text-emerald-900">Ficha grabada correctamente</p>
                    <p className="mt-2 text-sm text-emerald-700">Retírela. Preparando la siguiente ficha...</p>
                  </>
                )}
                {readerState === 'error' && (
                  <>
                    <div className="text-4xl text-red-600">!</div>
                    <p className="mt-2 text-xl font-bold text-red-900">No se pudo grabar</p>
                    <p className="mt-2 text-sm text-red-700">{readerError}</p>
                    <PrimaryButton
                      type="button"
                      onClick={() => setBulkAttempt((attempt) => attempt + 1)}
                      className="mt-5 bg-red-600 hover:bg-red-700"
                    >
                      Reintentar esta pulsera
                    </PrimaryButton>
                  </>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={stopBulkWriter}
            className="mt-7 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
          >
            {readerState === 'completed' ? 'Cerrar' : 'Detener grabación'}
          </button>
        </div>
      </Modal>

      <PulseraFormModal
        key={selectedPulsera?.id ?? 'create'}
        show={showPulseraModal}
        pulsera={selectedPulsera}
        hijos={hijos}
        participantes={participantes}
        equipajes={equipajes}
        onClose={closePulseraModal}
      />
    </AuthenticatedLayout>
  );
}
