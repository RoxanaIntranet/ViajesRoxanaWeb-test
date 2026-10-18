import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, ClipboardList, Droplets, Pill, Shield, Syringe } from 'lucide-react';
import {
    Field,
    FichaLayout,
    FormCheckbox,
    FormFooter,
    FormInput,
    FormSelect,
    FormTextarea,
    SectionCard,
    YesNoToggle,
} from '@/Pages/PerfilHijo/FichaFormUi';
import {
    formatMissingHint,
    getFirstName,
    hasFormError,
    notifyMissingField,
    notifySaveFailed,
} from '@/Pages/PerfilHijo/utils';

const VACUNA_NO_RECUERDA = 'No recuerda';
const VACUNA_OTROS = 'Otros';
const VACUNAS_CONOCIDAS = [
    'Tétano',
    'Hepatitis B',
    'Sarampión',
    'Rubeola',
    'Gripe',
    'Fiebre amarilla',
    'Tuberculosis',
    'COVID-19',
    VACUNA_NO_RECUERDA,
];
const VACUNAS = [...VACUNAS_CONOCIDAS, VACUNA_OTROS];

function splitVacunas(checklist = []) {
    if (checklist.includes(VACUNA_NO_RECUERDA)) {
        return {
            known: [VACUNA_NO_RECUERDA],
            otrosTexto: '',
            otrosChecked: false,
        };
    }

    const known = [];
    const custom = [];

    checklist.forEach((vacuna) => {
        if (vacuna === VACUNA_OTROS) return;
        if (VACUNAS_CONOCIDAS.includes(vacuna)) known.push(vacuna);
        else custom.push(vacuna);
    });

    return {
        known,
        otrosTexto: custom.join(', '),
        otrosChecked: custom.length > 0 || checklist.includes(VACUNA_OTROS),
    };
}
function buildVacunasChecklist(checklist = [], vacunaOtros = '') {
    const known = checklist.filter((vacuna) => vacuna !== VACUNA_OTROS);
    const detalle = String(vacunaOtros || '').trim();

    if (!checklist.includes(VACUNA_OTROS)) {
        return known;
    }

    return detalle ? [...known, detalle] : [...known, VACUNA_OTROS];
}
function answeredYesNo(value) {
    return value === 'Sí' || value === 'No';
}

export default function FormFichaSalud({ saludFicha, hijo, onProgressChange }) {
    const illnessText = String(saludFicha?.condicion_medica || saludFicha?.detalle_enfermedad || '').trim();
    const vacunasIniciales = splitVacunas(saludFicha?.vacunas_checklist || []);
    const { data, setData, post, processing, errors, transform, recentlySuccessful, isDirty, defaults } = useForm({
        grupo_sanguineo: saludFicha?.grupo_sanguineo || '',
        factor_rh: saludFicha?.factor_rh || '',
        recibe_tratamientos: saludFicha?.recibe_tratamientos || '',
        condicion_medica: illnessText,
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
        vacunas_checklist: vacunasIniciales.otrosChecked
            ? [...vacunasIniciales.known, VACUNA_OTROS]
            : vacunasIniciales.known,
        vacuna_otros: vacunasIniciales.otrosTexto,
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

    const [tieneEnfermedad, setTieneEnfermedad] = useState(
        illnessText ? 'Sí' : (saludFicha ? 'No' : '')
    );
    const [tieneAlergia, setTieneAlergia] = useState(
        saludFicha?.detalle_alergia ? 'Sí' : (saludFicha ? 'No' : '')
    );
    const [tomaMedicamento, setTomaMedicamento] = useState(
        saludFicha?.nombre_medicamento ? 'Sí' : (saludFicha ? 'No' : '')
    );

    const firstName = getFirstName(hijo?.nombres) || 'el estudiante';

    const { percentage, missingHint } = useMemo(() => {
        const campos = [
            ['grupo sanguíneo', Boolean(data.grupo_sanguineo)],
            ['factor Rh', Boolean(data.factor_rh)],
            ['pregunta sobre enfermedades', answeredYesNo(tieneEnfermedad)],
            ['pregunta sobre medicamentos', answeredYesNo(tomaMedicamento)],
            ['pregunta sobre alergias', answeredYesNo(tieneAlergia)],
            ['pregunta sobre seguro', answeredYesNo(data.tiene_seguro_particular)],
        ];

        if (tieneEnfermedad === 'Sí') {
            campos.push(['enfermedad o condición', Boolean(String(data.condicion_medica || '').trim())]);
        }
        if (tomaMedicamento === 'Sí') {
            campos.push(['nombre del medicamento', Boolean(String(data.nombre_medicamento || '').trim())]);
        }
        if (tieneAlergia === 'Sí') {
            campos.push(['detalle de la alergia', Boolean(String(data.detalle_alergia || '').trim())]);
        }
        if (data.tiene_seguro_particular === 'Sí') {
            campos.push(['nombre del seguro', Boolean(String(data.nombre_seguro || '').trim())]);
        }
        // Las vacunas son opcionales; describir «Otros» es necesario si se selecciona.
        if (data.vacunas_checklist.includes(VACUNA_OTROS)) {
            campos.push(['nombre de la otra vacuna', Boolean(String(data.vacuna_otros || '').trim())]);
        }

        const pendientes = campos.filter(([, completo]) => !completo).map(([label]) => label);
        return {
            percentage: Math.round(((campos.length - pendientes.length) / campos.length) * 100),
            missingHint: pendientes.length ? formatMissingHint(pendientes) : null,
        };
    }, [data, tieneEnfermedad, tomaMedicamento, tieneAlergia]);

    const progressCallback = useRef(onProgressChange);
    useEffect(() => { progressCallback.current = onProgressChange; }, [onProgressChange]);
    useEffect(() => {
        progressCallback.current?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    transform((form) => {
        const recibeTratamientos = (tieneEnfermedad === 'Sí' || tomaMedicamento === 'Sí') ? 'Sí' : 'No';
        const condicion = tieneEnfermedad === 'Sí' ? String(form.condicion_medica || '').trim() : '';

        const { vacuna_otros: vacunaOtrosDetalle, ...rest } = form;

        return {
            ...rest,
            recibe_tratamientos: recibeTratamientos,
            condicion_medica: condicion,
            // El doctor todavía lee enfermedades_preexistentes; se guarda el mismo dato.
            detalle_enfermedad: condicion,
            nombre_medicamento: tomaMedicamento === 'Sí' ? form.nombre_medicamento : '',
            frecuencia: tomaMedicamento === 'Sí' ? form.frecuencia : '',
            medicamento_enfermedad: '',
            frecuencia_enfermedad: '',
            quien_administra_enfermedad: '',
            observaciones_enfermedad: '',
            detalle_alergia: tieneAlergia === 'Sí' ? form.detalle_alergia : '',
            observaciones_alergia: tieneAlergia === 'Sí' ? form.observaciones_alergia : '',
            medicamento_control: tieneAlergia === 'Sí' ? form.medicamento_control : '',
            nombre_seguro: form.tiene_seguro_particular === 'Sí' ? form.nombre_seguro : '',
            numero_poliza: form.tiene_seguro_particular === 'Sí' ? form.numero_poliza : '',
            telefono_contacto: form.tiene_seguro_particular === 'Sí' ? form.telefono_contacto : '',
            administradora: form.tiene_seguro_particular === 'Sí' ? form.administradora : '',
            vacunas_checklist: buildVacunasChecklist(form.vacunas_checklist, vacunaOtrosDetalle),
        };
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (processing) return;

        if (!data.grupo_sanguineo) {
            notifyMissingField('grupo_sanguineo', 'Falta el tipo de sangre', 'Elija el grupo sanguíneo.');
            return;
        }

        if (!data.factor_rh) {
            notifyMissingField('factor_rh', 'Falta el tipo de sangre', 'Elija si es positivo o negativo.');
            return;
        }

        if (!answeredYesNo(tieneEnfermedad)) {
            notifyMissingField('tiene_enfermedad', 'Faltan preguntas', `Indica si ${firstName} tiene alguna enfermedad.`);
            return;
        }

        if (tieneEnfermedad === 'Sí' && !String(data.condicion_medica || '').trim()) {
            notifyMissingField('condicion_medica', 'Falta un dato', `Escriba cuál es la enfermedad o condición de ${firstName}.`);
            return;
        }

        if (!answeredYesNo(tomaMedicamento)) {
            notifyMissingField('toma_medicamento', 'Faltan preguntas', 'Indica si toma algún medicamento ahora.');
            return;
        }

        if (tomaMedicamento === 'Sí' && !String(data.nombre_medicamento || '').trim()) {
            notifyMissingField('nombre_medicamento', 'Falta un dato', 'Escriba el nombre del medicamento.');
            return;
        }

        if (!answeredYesNo(tieneAlergia)) {
            notifyMissingField('tiene_alergia', 'Faltan preguntas', `Indica si ${firstName} tiene alguna alergia.`);
            return;
        }

        if (tieneAlergia === 'Sí' && !String(data.detalle_alergia || '').trim()) {
            notifyMissingField('detalle_alergia', 'Falta un dato', 'Escriba a qué es alérgico.');
            return;
        }

        if (!answeredYesNo(data.tiene_seguro_particular)) {
            notifyMissingField('tiene_seguro_particular', 'Faltan preguntas', 'Indica si tiene otro seguro de salud.');
            return;
        }

        if (data.tiene_seguro_particular === 'Sí' && !String(data.nombre_seguro || '').trim()) {
            notifyMissingField('nombre_seguro', 'Falta un dato', 'Escriba el nombre del seguro.');
            return;
        }

        if (data.vacunas_checklist.includes(VACUNA_OTROS) && !String(data.vacuna_otros || '').trim()) {
            notifyMissingField('vacuna_otros', 'Falta un dato', 'Escriba el nombre de la otra vacuna.');
            return;
        }

        if ((data.informacion_adicional || '').length > 2000) {
            notifyMissingField('informacion_adicional', 'Texto muy largo', 'La nota extra no debe pasar de 2000 caracteres.');
            return;
        }

        post(route('salud.ficha.store', hijo.id), {
            onSuccess: () => defaults(),
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['grupo_sanguineo'])) {
                    notifyMissingField('grupo_sanguineo', 'Falta el tipo de sangre', 'Elija el grupo sanguíneo.');
                    return;
                }

                if (hasFormError(formErrors, ['factor_rh'])) {
                    notifyMissingField('factor_rh', 'Falta el tipo de sangre', 'Elija si es positivo o negativo.');
                    return;
                }

                if (hasFormError(formErrors, ['recibe_tratamientos'])) {
                    notifyMissingField('tiene_enfermedad', 'Faltan preguntas', 'Responde Sí o No en enfermedad y medicamento.');
                    return;
                }

                if (hasFormError(formErrors, ['tiene_seguro_particular'])) {
                    notifyMissingField('tiene_seguro_particular', 'Faltan preguntas', 'Indica si tiene otro seguro de salud.');
                    return;
                }

                if (hasFormError(formErrors, ['informacion_adicional', 'observaciones', 'observaciones_alergia', 'observaciones_enfermedad'])) {
                    notifyMissingField('informacion_adicional', 'Texto muy largo', 'La nota extra no debe pasar el límite permitido.');
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const handleVacunaChange = (vacuna, checked) => {
        if (vacuna === VACUNA_NO_RECUERDA) {
            setData({
                ...data,
                vacunas_checklist: checked ? [VACUNA_NO_RECUERDA] : [],
                vacuna_otros: checked ? '' : data.vacuna_otros,
            });
            return;
        }

        const withoutUnknown = data.vacunas_checklist.filter((item) => item !== VACUNA_NO_RECUERDA);
        const updated = checked
            ? [...withoutUnknown, vacuna]
            : withoutUnknown.filter((item) => item !== vacuna);

        setData({
            ...data,
            vacunas_checklist: updated,
            vacuna_otros: vacuna === VACUNA_OTROS && !checked ? '' : data.vacuna_otros,
        });
    };

    return (
        <FichaLayout
            hijo={hijo}
            onSubmit={handleSubmit}
            processing={processing}
        >
            <SectionCard
                icon={Droplets}
                title="Tipo de sangre"
                description="El doctor lo usa si hay una emergencia."
            >
                <Field label="Grupo sanguíneo" htmlFor="grupo_sanguineo" error={errors.grupo_sanguineo}>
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

                <Field label="¿Es positivo o negativo?" htmlFor="factor_rh" error={errors.factor_rh}>
                    <FormSelect
                        id="factor_rh"
                        value={data.factor_rh}
                        onChange={(e) => setData('factor_rh', e.target.value)}
                    >
                        <option value="">Seleccionar</option>
                        <option value="+">Positivo (+)</option>
                        <option value="-">Negativo (−)</option>
                    </FormSelect>
                </Field>
            </SectionCard>

            <SectionCard
                icon={Pill}
                title="Enfermedad y medicamentos"
            >
                <YesNoToggle
                    name="tiene_enfermedad"
                    question="¿Su hijo(a) tiene alguna enfermedad o condición médica?"
                    hint="Ejemplo: asma, diabetes o epilepsia."
                    value={tieneEnfermedad}
                    onChange={(value) => {
                        setTieneEnfermedad(value);
                        if (value === 'No') {
                            setData({
                                ...data,
                                condicion_medica: '',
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
                    <Field label="¿Cuál es la enfermedad o condición?" htmlFor="condicion_medica" error={errors.condicion_medica}>
                        <FormInput
                            id="condicion_medica"
                            value={data.condicion_medica}
                            onChange={(e) => setData('condicion_medica', e.target.value)}
                            placeholder="Ej. Asma"
                        />
                    </Field>
                )}

                <YesNoToggle
                    name="toma_medicamento"
                    question="¿Su hijo(a) toma algún medicamento actualmente?"
                    value={tomaMedicamento}
                    onChange={(value) => {
                        setTomaMedicamento(value);
                        if (value === 'No') {
                            setData({
                                ...data,
                                nombre_medicamento: '',
                                frecuencia: '',
                                quien_administra: '',
                                observaciones: '',
                            });
                        }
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
                        <Field
                            label="¿Cada cuánto?"
                            htmlFor="frecuencia"
                            optional
                            error={errors.frecuencia}
                        >
                            <FormInput
                                id="frecuencia"
                                value={data.frecuencia}
                                onChange={(e) => setData('frecuencia', e.target.value)}
                                placeholder="Ej. Cada 8 horas"
                            />
                        </Field>
                    </div>
                )}
            </SectionCard>

            <SectionCard
                icon={AlertTriangle}
                title="Alergias"
                description="Indica las alergias conocidas del estudiante."
            >
                <YesNoToggle
                    name="tiene_alergia"
                    question="¿Su hijo(a) tiene alguna alergia conocida?"
                    hint="Si tiene alguna alergia, anótala aquí."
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
                    <div className="grid gap-4">
                        <Field label="¿Qué alergias tiene?" htmlFor="detalle_alergia" error={errors.detalle_alergia}>
                            <FormInput
                                id="detalle_alergia"
                                value={data.detalle_alergia}
                                onChange={(e) => setData('detalle_alergia', e.target.value)}
                                placeholder="Ej. Penicilina"
                            />
                        </Field>
                        <Field
                            label="¿Qué cuidados debemos tener en caso de una reacción?"
                            htmlFor="observaciones_alergia"
                            optional
                            hint="Medicamento de rescate o a quién avisar."
                            error={errors.observaciones_alergia}
                        >
                            <FormTextarea
                                id="observaciones_alergia"
                                rows="3"
                                value={data.observaciones_alergia}
                                onChange={(e) => setData('observaciones_alergia', e.target.value)}
                                placeholder="Describe las indicaciones que recibiste del médico."
                            />
                        </Field>
                    </div>
                )}
            </SectionCard>

            <SectionCard
                icon={Shield}
                title="Seguro"
                description="Indica si cuenta con un seguro de salud particular."
            >
                <YesNoToggle
                    name="tiene_seguro_particular"
                    question="¿Su hijo(a) tiene un seguro de salud particular?"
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
                    <p className="mt-1 text-base text-red-600">{errors.tiene_seguro_particular}</p>
                )}

                {data.tiene_seguro_particular === 'Sí' && (
                    <div className="grid gap-4">
                        <Field label="Nombre del seguro" htmlFor="nombre_seguro" error={errors.nombre_seguro}>
                            <FormInput
                                id="nombre_seguro"
                                value={data.nombre_seguro}
                                onChange={(e) => setData('nombre_seguro', e.target.value)}
                                placeholder="Ej. Pacífico o SIS"
                                maxLength={30}
                            />
                        </Field>
                        <Field
                            label="Número de póliza"
                            htmlFor="numero_poliza"
                            optional
                            error={errors.numero_poliza}
                        >
                            <FormInput
                                id="numero_poliza"
                                value={data.numero_poliza}
                                onChange={(e) => setData('numero_poliza', e.target.value)}
                                placeholder="Si lo tienes a mano"
                                maxLength={20}
                            />
                        </Field>
                        <Field
                            label="Teléfono de aseguradora"
                            htmlFor="telefono_contacto"
                            optional
                            error={errors.telefono_contacto}
                        >
                            <FormInput
                                id="telefono_contacto"
                                type="tel"
                                inputMode="tel"
                                value={data.telefono_contacto}
                                onChange={(e) => setData('telefono_contacto', e.target.value)}
                                placeholder="Ej. 987654321"
                                maxLength={15}
                            />
                        </Field>
                    </div>
                )}
            </SectionCard>

            <SectionCard
                icon={Syringe}
                title="Vacunas"
                description="Márcalas solo si las recuerdas. “No recuerda” reemplaza cualquier vacuna seleccionada."
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
                    {VACUNAS.map((vacuna) => (
                        <FormCheckbox
                            key={vacuna}
                            id={`vacuna-${vacuna}`}
                            checked={data.vacunas_checklist.includes(vacuna)}
                            onChange={(e) => handleVacunaChange(vacuna, e.target.checked)}
                        >
                            {vacuna}
                        </FormCheckbox>
                    ))}
                </div>
                {data.vacunas_checklist.includes(VACUNA_OTROS) && (
                    <Field label="¿Cuál vacuna?" htmlFor="vacuna_otros" error={errors.vacuna_otros || errors.vacunas_checklist}>
                        <FormInput
                            id="vacuna_otros"
                            value={data.vacuna_otros}
                            onChange={(e) => setData('vacuna_otros', e.target.value)}
                            placeholder="Ej. Varicela"
                            maxLength={80}
                        />
                    </Field>
                )}
            </SectionCard>

            <SectionCard
                icon={ClipboardList}
                title="Información adicional para el equipo médico"
            >
                <Field
                    label="¿Hay alguna condición de salud o actividad física que debamos saber?"
                    htmlFor="informacion_adicional"
                    optional
                    error={errors.informacion_adicional}
                >
                    <FormTextarea
                        id="informacion_adicional"
                        maxLength={2000}
                        rows="3"
                        value={data.informacion_adicional}
                        onChange={(e) => setData('informacion_adicional', e.target.value)}
                        placeholder="Ej. Necesita usar su inhalador frecuentemente."
                    />
                </Field>
            </SectionCard>

            <FormFooter
                processing={processing}
                saved={recentlySuccessful}
                dirty={isDirty}
                submitLabel="Guardar ficha médica"
            />
        </FichaLayout>
    );
}
