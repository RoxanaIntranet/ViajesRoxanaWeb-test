// El número es el rol que se guarda. Los kilos vienen del grupo y de peso_kg en cada maleta.
export const TIPO_CABINA = 1;
export const TIPO_BODEGA = 2;

const OPCIONES_POR_DEFECTO = [
    {
        value: TIPO_CABINA,
        title: 'Maleta de cabina',
        hint: '8 kg',
        label: 'Maleta de cabina (8 kg)',
        kg: 8,
    },
    {
        value: TIPO_BODEGA,
        title: 'Maleta de bodega',
        hint: '23 kg',
        label: 'Maleta de bodega (23 kg)',
        kg: 23,
    },
];

// Un arreglo (aunque esté vacío) es la config del grupo. Sin arreglo, se usa 8 y 23.
export function opcionesEquipaje(opciones) {
    if (Array.isArray(opciones)) {
        return opciones;
    }

    return OPCIONES_POR_DEFECTO;
}

export function etiquetaTipoMaleta(value, kg = null) {
    const rol = Number(value);
    const nombre = rol === TIPO_CABINA
        ? 'Maleta de cabina'
        : rol === TIPO_BODEGA
            ? 'Maleta de bodega'
            : null;

    if (!nombre) {
        return value == null || value === '' ? '' : String(value);
    }

    const kilos = kg == null || kg === '' ? null : Number(kg);

    return kilos ? `${nombre} (${kilos} kg)` : nombre;
}

export function tipoMaleta(value, kg = null) {
    const rol = Number(value);
    if (rol !== TIPO_CABINA && rol !== TIPO_BODEGA) {
        return null;
    }

    const kilos = kg == null || kg === '' ? null : Number(kg);

    return {
        value: rol,
        title: rol === TIPO_CABINA ? 'Maleta de cabina' : 'Maleta de bodega',
        hint: kilos ? `${kilos} kg` : '',
        label: etiquetaTipoMaleta(rol, kilos),
        kg: kilos,
    };
}

export function choicesFromOpciones(opciones) {
    const lista = opcionesEquipaje(opciones);
    const cabina = lista.find((opcion) => Number(opcion.value) === TIPO_CABINA);
    const bodega = lista.find((opcion) => Number(opcion.value) === TIPO_BODEGA);
    const choices = [];

    if (cabina) {
        choices.push({ title: `1 maleta de cabina (${cabina.kg} kg)`, types: [TIPO_CABINA] });
    }
    if (bodega) {
        choices.push({ title: `1 maleta de bodega (${bodega.kg} kg)`, types: [TIPO_BODEGA] });
    }
    if (cabina && bodega) {
        choices.push({ title: '2 maletas: cabina + bodega', types: [TIPO_CABINA, TIPO_BODEGA] });
    }

    return choices;
}
