import React from 'react';

export function calculateAge(fechaNacimiento) {
  const birth = new Date(fechaNacimiento);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age;
}

export function getPulserasSelect(hijo, pulserasDisponibles) {
  const opciones = [...pulserasDisponibles];
  if (hijo.pulsera_nfc && !opciones.some((p) => p.id === hijo.pulsera_nfc.id)) {
    opciones.unshift(hijo.pulsera_nfc);
  }
  return opciones;
}

/** Payload mínimo requerido por hijos.update al alternar ver_fichas. */
export function buildVerFichasUpdatePayload(hijo, verFichas) {
  return {
    user_id: hijo.user_id,
    nombres: hijo.nombres,
    doc_numero: hijo.doc_numero,
    nums_emergencia: hijo.nums_emergencia || [],
    fecha_nacimiento: hijo.fecha_nacimiento ?? null,
    ver_fichas: verFichas,
  };
}

export function getStatusBadge(activo) {
  return activo ? (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
      <span className="inline-flex h-2 w-2 rounded-full bg-green-500 mr-2"></span>
      Activo
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
      <span className="inline-flex h-2 w-2 rounded-full bg-red-500 mr-2"></span>
      Inactivo
    </span>
  );
}
