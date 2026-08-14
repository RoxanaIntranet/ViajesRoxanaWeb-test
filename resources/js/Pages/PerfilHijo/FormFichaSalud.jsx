import { useEffect, useMemo, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Checkbox } from '@/Components/ui';
import {
    Field,
    FormCard,
    FormFooter,
    FormInput,
    FormSelect,
    FormTextarea,
    YesNoToggle,
} from '@/Pages/PerfilHijo/formUi';
import {
    formatMissingHint,
    getFirstName,
    hasFormError,
    notifyError,
    notifyFichaSaludSaved,
    notifySaveFailed,
} from '@/Pages/PerfilHijo/utils';

const VACUNAS = [
    'Tétano',
    'Hepatitis B',
    'Sarampión',
    'Rubeola',
    'Gripe',
    'Fiebre amarilla',
    'Tuberculosis',
    'COVID-19',
    'No Recuerda',
];

export default function FormFichaSalud({ saludFicha, hijo, onProgressChange }) {
    const { data, setData, post, processing, errors } = useForm({
        grupo_sanguineo: saludFicha?.grupo_sanguineo || '',
        factor_rh: saludFicha?.factor_rh || '',
        recibe_tratamientos: saludFicha?.recibe_tratamientos || '',
        condicion_medica: saludFicha?.condicion_medica || '',
        nombre_medicamento: saludFicha?.nombre_medicamento || '',
        frecuencia: saludFicha?.frecuencia || '',
        quien_administra: saludFicha?.quien_administra || '',
        observaciones: saludFicha?.observaciones || '',
        detalle_enfermedad: saludFicha?.detalle_enfermedad || '',
        medicamento_enfermedad: saludFicha?.medicamento_enfermedad || '',
        frecuencia_enfermedad: saludFicha?.frecuencia_enfermedad || '',
        quien_administra_enfermedad: saludFicha?.quien_administra_enfermedad || '',
        observaciones_enfermedad: saludFicha?.observaciones_enfermedad || '',
        detalle_alergia: saludFicha?.detalle_alergia || '',
        medicamento_control: saludFicha?.medicamento_control || '',
        frecuencia_alergia: saludFicha?.frecuencia_alergia || '',
        quien_administra_alergia: saludFicha?.quien_administra_alergia || '',
        observaciones_alergia: saludFicha?.observaciones_alergia || '',
        vacunas_checklist: saludFicha?.vacunas_checklist || [],
        dosis_covid: saludFicha?.dosis_covid || '',
        efectos_covid: saludFicha?.efectos_covid || '',
        tiene_seguro_particular: saludFicha?.tiene_seguro_particular || '',
        nombre_seguro: saludFicha?.nombre_seguro || '',
        administradora: saludFicha?.administradora || '',
        numero_poliza: saludFicha?.numero_poliza || '',
        telefono_contacto: saludFicha?.telefono_contacto || '',
        informacion_adicional: saludFicha?.informacion_adicional || '',
        archivo_adjunto: null,
    });

    const [tieneEnfermedad, setTieneEnfermedad] = useState(saludFicha?.detalle_enfermedad ? 'Sí' : '');
    const [tieneAlergia, setTieneAlergia] = useState(saludFicha?.detalle_alergia ? 'Sí' : '');
    const [tomaMedicamento, setTomaMedicamento] = useState(saludFicha?.nombre_medicamento ? 'Sí' : '');

    const firstName = getFirstName(hijo?.nombres) || 'el estudiante';

    const { percentage, missingHint } = useMemo(() => {
        const missing = [];
        let total = 4;
        let filled = 0;

        if (data.grupo_sanguineo) filled += 1;
        else missing.push('grupo sanguíneo');

        if (data.factor_rh) filled += 1;
        else missing.push('factor Rh');

        if (data.recibe_tratamientos === 'Sí' || data.recibe_tratamientos === 'No') filled += 1;
        else missing.push('tratamientos');

        if (data.tiene_seguro_particular === 'Sí' || data.tiene_seguro_particular === 'No') filled += 1;
        else missing.push('seguro particular');

        if (data.recibe_tratamientos === 'Sí') {
            total += 1;
            if (data.condicion_medica) filled += 1;
            else missing.push('condición médica');
        }

        if (tieneEnfermedad === 'Sí') {
            total += 1;
            if (data.detalle_enfermedad) filled += 1;
            else missing.push('enfermedad');
        }

        if (tieneAlergia === 'Sí') {
            total += 1;
            if (data.detalle_alergia) filled += 1;
            else missing.push('alergia');
        }

        if (data.vacunas_checklist.length > 0) {
            total += 1;
            filled += 1;
        } else {
            missing.push('Vacunas');
        }

        return {
            percentage: total > 0 ? Math.round((filled / total) * 100) : 0,
            missingHint: formatMissingHint(missing),
        };
    }, [data, tieneEnfermedad, tieneAlergia]);

    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!data.grupo_sanguineo || !data.factor_rh) {
            notifyError(
                'Faltan datos obligatorios',
                'Por favor, selecciona tu grupo sanguíneo y factor Rh antes de guardar.'
            );
            return;
        }

        if (
            data.recibe_tratamientos !== 'Sí' && data.recibe_tratamientos !== 'No'
            || data.tiene_seguro_particular !== 'Sí' && data.tiene_seguro_particular !== 'No'
        ) {
            notifyError(
                'Faltan preguntas por responder',
                'Por favor, indica "Sí" o "No" en todas las preguntas sobre el estado de salud.'
            );
            return;
        }

        const needsDetail = (
            (data.recibe_tratamientos === 'Sí' && !String(data.condicion_medica || '').trim())
            || (tomaMedicamento === 'Sí' && !String(data.nombre_medicamento || '').trim())
            || (tieneEnfermedad === 'Sí' && !String(data.detalle_enfermedad || '').trim())
            || (tieneAlergia === 'Sí' && !String(data.detalle_alergia || '').trim())
        );

        if (needsDetail) {
            notifyError(
                'Especificación requerida',
                'Seleccionaste una opción que requiere detalle; completa el campo de texto correspondiente.'
            );
            return;
        }

        if ((data.informacion_adicional || '').length > 2000) {
            notifyError(
                'Texto demasiado largo',
                'La información adicional no debe superar los 2000 caracteres.'
            );
            return;
        }

        post(route('salud.ficha.store', hijo.id), {
            onSuccess: () => notifyFichaSaludSaved(),
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['grupo_sanguineo', 'factor_rh'])) {
                    notifyError(
                        'Faltan datos obligatorios',
                        'Por favor, selecciona tu grupo sanguíneo y factor Rh antes de guardar.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['recibe_tratamientos', 'tiene_seguro_particular'])) {
                    notifyError(
                        'Faltan preguntas por responder',
                        'Por favor, indica "Sí" o "No" en todas las preguntas sobre el estado de salud.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['informacion_adicional', 'observaciones', 'observaciones_alergia', 'observaciones_enfermedad'])) {
                    notifyError(
                        'Texto demasiado largo',
                        'La información adicional no debe superar el límite de caracteres permitido.'
                    );
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const handleVacunaChange = (vacuna, checked) => {
        const updated = checked
            ? [...data.vacunas_checklist, vacuna]
            : data.vacunas_checklist.filter((item) => item !== vacuna);
        setData('vacunas_checklist', updated);
    };

    return (
        <form onSubmit={handleSubmit}>
            <FormCard>
                <div className="grid gap-10 lg:grid-cols-2">
                    <section className="space-y-6">
                        <h3 className="text-lg font-bold text-gray-900">Información médica básica</h3>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Grupo sanguíneo" htmlFor="grupo_sanguineo" hint="O, A, B o AB" error={errors.grupo_sanguineo}>
                                <FormSelect
                                    id="grupo_sanguineo"
                                    value={data.grupo_sanguineo}
                                    onChange={(e) => setData('grupo_sanguineo', e.target.value)}
                                >
                                    <option value="">Seleccionar</option>
                                    <option value="O">O</option>
                                    <option value="A">A</option>
                                    <option value="B">B</option>
                                    <option value="AB">AB</option>
                                </FormSelect>
                            </Field>

                            <Field label="Factor Rh" htmlFor="factor_rh" hint="Positivo (+) o negativo (-)" error={errors.factor_rh}>
                                <FormSelect
                                    id="factor_rh"
                                    value={data.factor_rh}
                                    onChange={(e) => setData('factor_rh', e.target.value)}
                                >
                                    <option value="">Seleccionar</option>
                                    <option value="+">Positivo (+)</option>
                                    <option value="-">Negativo (-)</option>
                                </FormSelect>
                            </Field>
                        </div>

                        <div>
                            <YesNoToggle
                                question="¿Recibe tratamiento médico actualmente?"
                                value={data.recibe_tratamientos}
                                onChange={(value) => {
                                    setData({
                                        ...data,
                                        recibe_tratamientos: value,
                                        condicion_medica: value === 'No' ? '' : data.condicion_medica,
                                    });
                                }}
                            />
                            {errors.recibe_tratamientos && (
                                <p className="mt-1 text-sm text-red-600">{errors.recibe_tratamientos}</p>
                            )}
                        </div>

                        {data.recibe_tratamientos === 'Sí' && (
                            <Field label="Condición médica" htmlFor="condicion_medica" error={errors.condicion_medica}>
                                <FormInput
                                    id="condicion_medica"
                                    value={data.condicion_medica}
                                    onChange={(e) => setData('condicion_medica', e.target.value)}
                                    placeholder="Ej. Asma, diabetes"
                                />
                            </Field>
                        )}

                        <YesNoToggle
                            question="¿Tiene alguna enfermedad preexistente?"
                            value={tieneEnfermedad}
                            onChange={(value) => {
                                setTieneEnfermedad(value);
                                if (value === 'No') {
                                    setData({
                                        ...data,
                                        detalle_enfermedad: '',
                                        medicamento_enfermedad: '',
                                        frecuencia_enfermedad: '',
                                        quien_administra_enfermedad: '',
                                        observaciones_enfermedad: '',
                                    });
                                }
                            }}
                        />

                        {tieneEnfermedad === 'Sí' && (
                            <div className="grid gap-4">
                                <Field label="Detalle de la enfermedad" htmlFor="detalle_enfermedad" error={errors.detalle_enfermedad}>
                                    <FormInput
                                        id="detalle_enfermedad"
                                        value={data.detalle_enfermedad}
                                        onChange={(e) => setData('detalle_enfermedad', e.target.value)}
                                        placeholder="Ej. Epilepsia"
                                    />
                                </Field>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Medicamento" htmlFor="medicamento_enfermedad" error={errors.medicamento_enfermedad}>
                                        <FormInput
                                            id="medicamento_enfermedad"
                                            value={data.medicamento_enfermedad}
                                            onChange={(e) => setData('medicamento_enfermedad', e.target.value)}
                                        />
                                    </Field>
                                    <Field label="Frecuencia" htmlFor="frecuencia_enfermedad" error={errors.frecuencia_enfermedad}>
                                        <FormInput
                                            id="frecuencia_enfermedad"
                                            value={data.frecuencia_enfermedad}
                                            onChange={(e) => setData('frecuencia_enfermedad', e.target.value)}
                                            placeholder="Ej. 1 vez al día"
                                        />
                                    </Field>
                                </div>
                            </div>
                        )}

                        <YesNoToggle
                            question={`¿${firstName} tiene alguna alergia?`}
                            value={tieneAlergia}
                            onChange={(value) => {
                                setTieneAlergia(value);
                                if (value === 'No') {
                                    setData({
                                        ...data,
                                        detalle_alergia: '',
                                        medicamento_control: '',
                                        frecuencia_alergia: '',
                                        quien_administra_alergia: '',
                                        observaciones_alergia: '',
                                    });
                                }
                            }}
                        />

                        {tieneAlergia === 'Sí' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Detalle de la alergia" htmlFor="detalle_alergia" error={errors.detalle_alergia}>
                                    <FormInput
                                        id="detalle_alergia"
                                        value={data.detalle_alergia}
                                        onChange={(e) => setData('detalle_alergia', e.target.value)}
                                        placeholder="Ej. Penicilina, maní"
                                    />
                                </Field>
                                <Field label="Medicamento de control" htmlFor="medicamento_control" error={errors.medicamento_control}>
                                    <FormInput
                                        id="medicamento_control"
                                        value={data.medicamento_control}
                                        onChange={(e) => setData('medicamento_control', e.target.value)}
                                        placeholder="Ej. Loratadina"
                                    />
                                </Field>
                            </div>
                        )}
                    </section>

                    <section className="space-y-6">
                        <h3 className="text-lg font-bold text-gray-900">Medicamentos y vacunas</h3>

                        <YesNoToggle
                            question="¿Toma algún medicamento actualmente?"
                            value={tomaMedicamento}
                            onChange={(value) => {
                                setTomaMedicamento(value);
                                setData({
                                    ...data,
                                    recibe_tratamientos:
                                        value === 'Sí' && data.recibe_tratamientos !== 'Sí'
                                            ? 'Sí'
                                            : data.recibe_tratamientos,
                                    nombre_medicamento: value === 'No' ? '' : data.nombre_medicamento,
                                    frecuencia: value === 'No' ? '' : data.frecuencia,
                                    quien_administra: value === 'No' ? '' : data.quien_administra,
                                    observaciones: value === 'No' ? '' : data.observaciones,
                                });
                            }}
                        />

                        {tomaMedicamento === 'Sí' && (
                            <div className="grid gap-4">
                                <Field label="Nombre del medicamento" htmlFor="nombre_medicamento" error={errors.nombre_medicamento}>
                                    <FormInput
                                        id="nombre_medicamento"
                                        value={data.nombre_medicamento}
                                        onChange={(e) => setData('nombre_medicamento', e.target.value)}
                                        placeholder="Ej. Salbutamol"
                                    />
                                </Field>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Frecuencia" htmlFor="frecuencia" error={errors.frecuencia}>
                                        <FormInput
                                            id="frecuencia"
                                            value={data.frecuencia}
                                            onChange={(e) => setData('frecuencia', e.target.value)}
                                            placeholder="Ej. Cada 8 horas"
                                        />
                                    </Field>
                                    <Field label="¿Quién lo administra?" htmlFor="quien_administra" error={errors.quien_administra}>
                                        <FormInput
                                            id="quien_administra"
                                            value={data.quien_administra}
                                            onChange={(e) => setData('quien_administra', e.target.value)}
                                        />
                                    </Field>
                                </div>
                            </div>
                        )}

                        <div>
                            <p className="mb-3 text-sm font-semibold text-gray-800">Vacunas registradas</p>
                            <div className="grid grid-cols-2 gap-3">
                                {VACUNAS.map((vacuna) => (
                                    <label key={vacuna} className="flex items-center gap-2 text-sm text-gray-700">
                                        <Checkbox
                                            checked={data.vacunas_checklist.includes(vacuna)}
                                            onChange={(e) => handleVacunaChange(vacuna, e.target.checked)}
                                        />
                                        {vacuna}
                                    </label>
                                ))}
                            </div>
                        </div>

                        {data.vacunas_checklist.includes('COVID-19') && (
                            <Field label="Dosis de COVID-19" htmlFor="dosis_covid" error={errors.dosis_covid}>
                                <FormInput
                                    id="dosis_covid"
                                    value={data.dosis_covid}
                                    onChange={(e) => setData('dosis_covid', e.target.value)}
                                    placeholder="Ej. 2 dosis"
                                />
                            </Field>
                        )}

                        <div>
                            <YesNoToggle
                                question="¿Tiene seguro particular?"
                                value={data.tiene_seguro_particular}
                                onChange={(value) => {
                                    setData({
                                        ...data,
                                        tiene_seguro_particular: value,
                                        nombre_seguro: value === 'No' ? '' : data.nombre_seguro,
                                        administradora: value === 'No' ? '' : data.administradora,
                                        numero_poliza: value === 'No' ? '' : data.numero_poliza,
                                        telefono_contacto: value === 'No' ? '' : data.telefono_contacto,
                                    });
                                }}
                            />
                            {errors.tiene_seguro_particular && (
                                <p className="mt-1 text-sm text-red-600">{errors.tiene_seguro_particular}</p>
                            )}
                        </div>

                        {data.tiene_seguro_particular === 'Sí' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Nombre del seguro" htmlFor="nombre_seguro" error={errors.nombre_seguro}>
                                    <FormInput
                                        id="nombre_seguro"
                                        value={data.nombre_seguro}
                                        onChange={(e) => setData('nombre_seguro', e.target.value)}
                                    />
                                </Field>
                                <Field label="Administradora" htmlFor="administradora" error={errors.administradora}>
                                    <FormInput
                                        id="administradora"
                                        value={data.administradora}
                                        onChange={(e) => setData('administradora', e.target.value)}
                                    />
                                </Field>
                                <Field label="N.º de póliza" htmlFor="numero_poliza" error={errors.numero_poliza}>
                                    <FormInput
                                        id="numero_poliza"
                                        value={data.numero_poliza}
                                        onChange={(e) => setData('numero_poliza', e.target.value)}
                                    />
                                </Field>
                                <Field label="Teléfono de contacto" htmlFor="telefono_contacto" error={errors.telefono_contacto}>
                                    <FormInput
                                        id="telefono_contacto"
                                        value={data.telefono_contacto}
                                        onChange={(e) => setData('telefono_contacto', e.target.value)}
                                    />
                                </Field>
                            </div>
                        )}

                        <Field
                            label="Indicaciones médicas adicionales"
                            htmlFor="informacion_adicional"
                            optional
                            hint="Incluye solo información que no hayas registrado antes."
                            error={errors.informacion_adicional}
                        >
                            <FormTextarea
                                id="informacion_adicional"
                                rows="3"
                                value={data.informacion_adicional}
                                onChange={(e) => setData('informacion_adicional', e.target.value)}
                            />
                        </Field>

                        {tieneAlergia === 'Sí' && (
                            <Field
                                label="Reacción e indicaciones"
                                htmlFor="observaciones_alergia"
                                error={errors.observaciones_alergia}
                            >
                                <FormTextarea
                                    id="observaciones_alergia"
                                    rows="3"
                                    value={data.observaciones_alergia}
                                    onChange={(e) => setData('observaciones_alergia', e.target.value)}
                                    placeholder="Describe la reacción y cómo actuar"
                                />
                            </Field>
                        )}
                    </section>
                </div>
            </FormCard>

            <FormFooter updatedAt={saludFicha?.updated_at} processing={processing} />
        </form>
    );
}
