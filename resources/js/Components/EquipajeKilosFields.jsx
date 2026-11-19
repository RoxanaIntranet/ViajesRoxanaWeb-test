import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import { TIPO_VIAJE_FULL_DAY } from '@/utils/tipoViaje';

export default function EquipajeKilosFields({ data, setData, errors }) {
    if (String(data.tipo_viaje) === String(TIPO_VIAJE_FULL_DAY)) {
        return null;
    }

    return (
        <>
            <div className="md:col-span-2">
                <p className="text-sm text-gray-600">
                    Kilos que podrá registrar el padre. Deja bodega vacío si el grupo solo lleva bolso de mano.
                    Cambiar el número no modifica las maletas que ya se registraron.
                </p>
            </div>
            <div>
                <InputLabel htmlFor="kg_cabina" value="Maleta de cabina (kg)" />
                <TextInput
                    id="kg_cabina"
                    type="number"
                    min="1"
                    max="40"
                    value={data.kg_cabina}
                    onChange={(e) => setData('kg_cabina', e.target.value)}
                    className="mt-1 block w-full"
                    placeholder="Ej: 8"
                />
                <p className="mt-1 text-xs text-gray-500">Bolso de mano. Vacío si este grupo no lleva cabina.</p>
                <InputError message={errors.kg_cabina} className="mt-2" />
            </div>
            <div>
                <InputLabel htmlFor="kg_bodega" value="Maleta de bodega (kg)" />
                <TextInput
                    id="kg_bodega"
                    type="number"
                    min="1"
                    max="40"
                    value={data.kg_bodega}
                    onChange={(e) => setData('kg_bodega', e.target.value)}
                    className="mt-1 block w-full"
                    placeholder="Ej: 23"
                />
                <p className="mt-1 text-xs text-gray-500">Va a bodega y puede llevar etiqueta NFC. Vacío si no hay bodega.</p>
                <InputError message={errors.kg_bodega} className="mt-2" />
            </div>
        </>
    );
}
