// El número es lo que se guarda. El texto solo se usa para mostrar y buscar.
export const TIPO_CABINA = 8;
export const TIPO_BODEGA = 23;

export const TIPOS_MALETA = [
    {
        value: TIPO_CABINA,
        title: 'Maleta de cabina',
        hint: '8 kg',
        label: 'Maleta de 8 kg',
    },
    {
        value: TIPO_BODEGA,
        title: 'Maleta de bodega',
        hint: '23 kg',
        label: 'Maleta de 23 kg',
    },
];

export function tipoMaleta(value) {
    return TIPOS_MALETA.find((tipo) => tipo.value === Number(value)) || null;
}

export function etiquetaTipoMaleta(value) {
    return tipoMaleta(value)?.label || (value == null || value === '' ? '' : String(value));
}
