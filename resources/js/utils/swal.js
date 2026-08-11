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

/**
 * Toast unificado (esquina + barra de carga).
 * success → verde; error → rojo (mismo layout).
 */
export const showToast = (title, type = 'success', position = 'top-end', text = '') => {
  const isSuccess = type === 'success';
  const isError = type === 'error';
  // Con texto largo damos más tiempo para leer (p. ej. toast post-registro)
  const timer = text ? 5500 : 3000;

  const Toast = Swal.mixin({
    toast: true,
    position,
    showConfirmButton: false,
    timer,
    timerProgressBar: true,
    customClass: {
      popup: isSuccess
        ? 'swal-toast-success'
        : isError
          ? 'swal-toast-error'
          : 'rounded-xl shadow-lg',
      icon: isSuccess
        ? 'swal-toast-success__icon'
        : isError
          ? 'swal-toast-error__icon'
          : '',
    },
    didOpen: (toast) => {
      toast.addEventListener('mouseenter', Swal.stopTimer);
      toast.addEventListener('mouseleave', Swal.resumeTimer);
    },
  });

  return Toast.fire({
    icon: type,
    ...(isSuccess ? { iconHtml: successCheckIcon } : {}),
    ...(isError ? { iconHtml: errorXIcon } : {}),
    title,
    text: text || undefined,
  });
};

// Todos los success usan el mismo toast de esquina (solo cambia el texto)
export const showSuccess = (title, text = '') => {
  return showToast(title, 'success', 'top-end', text);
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
