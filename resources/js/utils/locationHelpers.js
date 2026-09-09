export const EMPTY_LOCATION_TITLE = 'Ubicación aún no registrada';
export const EMPTY_LOCATION_HINT = 'Se mostrará tras el primer envío';

export function hasLocationCoords(location) {
    return location?.latitude != null && location?.longitude != null;
}

/**
 * Interpreta GET /hijo-location/:id/last.
 * Sin trazabilidad o GPS: estado vacío. No se trata como error para el padre.
 */
export async function readLastLocationResponse(response) {
    let data = null;

    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (hasLocationCoords(data?.location)) {
        return { location: data.location, empty: false };
    }

    return { location: null, empty: true };
}
