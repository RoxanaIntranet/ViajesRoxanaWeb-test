import Swal from 'sweetalert2';

// Configuración base personalizada para el tema de la app
const swalConfig = {
  customClass: {
    confirmButton: 'bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-xl font-semibold transition-colors',
    cancelButton: 'bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-2 rounded-xl font-semibold transition-colors mr-3',
    popup: 'rounded-2xl shadow-2xl',
    title: 'text-gray-800 font-bold',
    content: 'text-gray-600',
    icon: 'border-0'
  },
  buttonsStyling: false,
  focusConfirm: false,
  allowOutsideClick: true,
  allowEscapeKey: true,
};

const successCheckIcon =
  '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="width:0.95rem;height:0.95rem;color:#fff"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>';

const errorXIcon =
  '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="width:0.95rem;height:0.95rem;color:#fff"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/></svg>';

const warningExclamationIcon =
  '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="width:0.95rem;height:0.95rem;color:#fff"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.166-.17 2.63-1.516 2.63H3.72c-1.347 0-2.189-1.464-1.515-2.63l6.28-10.875zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"/></svg>';

const TOAST_POPUP_CLASS = {
  success: 'swal-toast-success',
  error: 'swal-toast-error',
  warning: 'swal-toast-warning',
};

const TOAST_ICON_CLASS = {
  success: 'swal-toast-success__icon',
  error: 'swal-toast-error__icon',
  warning: 'swal-toast-warning__icon',
};

const TOAST_ICON_HTML = {
  success: successCheckIcon,
  error: errorXIcon,
  warning: warningExclamationIcon,
};

/**
 * Toast unificado (esquina + barra de carga).
 * success → verde; error → rojo; warning → ámbar (mismo layout).
 */
export const showToast = (title, type = 'success', position = 'top-end', text = '') => {
  const toastType = TOAST_POPUP_CLASS[type] ? type : 'success';
  const toastDurations = {
    success: text ? 2600 : 1800,
    warning: text ? 3800 : 2800,
    error: text ? 4800 : 3500,
  };
  const timer = toastDurations[toastType];

  const Toast = Swal.mixin({
    toast: true,
    position,
    showConfirmButton: false,
    timer,
    timerProgressBar: true,
    customClass: {
      popup: TOAST_POPUP_CLASS[toastType],
      icon: TOAST_ICON_CLASS[toastType],
    },
    didOpen: (toast) => {
      toast.addEventListener('mouseenter', Swal.stopTimer);
      toast.addEventListener('mouseleave', Swal.resumeTimer);
    },
  });

  return Toast.fire({
    icon: toastType,
    iconHtml: TOAST_ICON_HTML[toastType],
    title,
    text: text || undefined,
  });
};

// Todos los success usan el mismo toast de esquina (solo cambia el texto)
export const showSuccess = (title, text = '') => {
  return showToast(title, 'success', 'top-end', text);
};

/**
 * Aviso centrado, no esquina. Lo usa el login cuando la cuenta ya se eliminó.
 */
export const showSuccessModal = (title, text = '') => {
  return Swal.fire({
    icon: 'success',
    title,
    text,
    confirmButtonText: 'Aceptar',
    confirmButtonColor: '#16a34a',
    customClass: {
      popup: 'rounded-2xl',
      title: 'text-slate-900',
    },
  });
};

export const showError = (title, text = '') => {
  return Swal.fire({
    ...swalConfig,
    icon: 'error',
    title: title,
    text: text,
    confirmButtonText: 'Cerrar',
    customClass: {
      ...swalConfig.customClass,
      confirmButton: 'bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-xl font-semibold transition-colors'
    }
  });
};

export const showWarning = (title, text = '') => {
  return Swal.fire({
    ...swalConfig,
    icon: 'warning',
    title: title,
    text: text,
    confirmButtonText: 'Entendido',
    customClass: {
      ...swalConfig.customClass,
      confirmButton: 'bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-2 rounded-xl font-semibold transition-colors'
    }
  });
};

export const showConfirm = (title, text = '', confirmText = 'Sí, confirmar', cancelText = 'Cancelar') => {
  return Swal.fire({
    ...swalConfig,
    icon: 'question',
    title: title,
    text: text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    reverseButtons: true,
  });
};

export const showDelete = (title = '¿Estás seguro?', text = 'Esta acción no se puede deshacer') => {
  return Swal.fire({
    ...swalConfig,
    icon: 'warning',
    title: title,
    text: text,
    showCancelButton: true,
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: {
      ...swalConfig.customClass,
      confirmButton: 'bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-xl font-semibold transition-colors'
    }
  });
};

export const showLoading = (title = 'Procesando...', text = 'Por favor espera un momento') => {
  return Swal.fire({
    ...swalConfig,
    title: title,
    text: text,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => {
      Swal.showLoading();
    }
  });
};

// Exportar Swal por defecto también para casos especiales
export default Swal;
