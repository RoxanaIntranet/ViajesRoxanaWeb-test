export const TIPO_VIAJE_FULL_DAY = 3;

export const TIPO_VIAJE_OPTIONS = [
  { value: '1', label: 'Viaje de promoción' },
  { value: '2', label: 'Viaje de estudio' },
  { value: '3', label: 'Viaje full day' },
  { value: '4', label: 'Viaje city' },
];

export const tipoViajeLabel = (value) =>
  TIPO_VIAJE_OPTIONS.find((option) => option.value === String(value))?.label ?? '—';
