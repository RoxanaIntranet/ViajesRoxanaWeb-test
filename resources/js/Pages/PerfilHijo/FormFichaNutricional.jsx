import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Apple, Utensils } from 'lucide-react';
import {
    Field,
    FichaLayout,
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

const DIETA_PRESETS = ['Omnívora', 'Vegetariana', 'Vegana'];
const DIETA_OPTIONS = [
    { value: 'Omnívora', label: 'Variada (incluye carnes y vegetales)' },
    { value: 'Vegetariana', label: 'Vegetariana' },
    { value: 'Vegana', label: 'Vegana' },
    { value: 'Otra', label: 'Otra' },
];

function dietaChipFromValue(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';
    if (DIETA_PRESETS.includes(trimmed)) return trimmed;
    return 'Otra';
}
export default function FormFichaNutricional({ nutricionFicha, hijo, onProgressChange }) {
    const notasIniciales = [
        nutricionFicha?.detalle_preferencia_alimentaria,
        nutricionFicha?.necesidades_comidas,
    ].filter((value) => String(value || '').trim()).join('\n');

    const { data, setData, post, processing, errors, transform, recentlySuccessful, isDirty, defaults } = useForm({
        tiene_alergia_alimentaria: nutricionFicha?.tiene_alergia_alimentaria || '',
        alimento_alergia: nutricionFicha?.alimento_alergia || '',
        reaccion_alergia: nutricionFicha?.reaccion_alergia || '',
        indicaciones_reaccion: nutricionFicha?.indicaciones_reaccion || '',
        alimentacion_medica: nutricionFicha?.alimentacion_medica || '',
        indicaciones_alimentarias: nutricionFicha?.indicaciones_alimentarias || '',
        alimento_evitar: nutricionFicha?.alimento_evitar || '',
        especificar_dieta: nutricionFicha?.especificar_dieta || '',
        detalle_preferencia_alimentaria: notasIniciales,
        restriccion_cultural: nutricionFicha?.restriccion_cultural || '',
        necesidades_comidas: nutricionFicha?.necesidades_comidas || '',
    });

    const [dietaEsOtra, setDietaEsOtra] = useState(
        dietaChipFromValue(nutricionFicha?.especificar_dieta) === 'Otra'
    );

    const firstName = getFirstName(hijo?.nombres) || 'el estudiante';
    const dietaChip = dietaEsOtra ? 'Otra' : dietaChipFromValue(data.especificar_dieta);

    const { percentage, missingHint } = useMemo(() => {
        const missing = [];
        let total = 2;
        let filled = 0;

        if (data.tiene_alergia_alimentaria === 'Sí' || data.tiene_alergia_alimentaria === 'No') filled += 1;
        else missing.push('pregunta sobre alergias o intolerancias');

        if (String(data.especificar_dieta || '').trim() !== '') filled += 1;
        else missing.push('tipo de alimentación');

        if (data.tiene_alergia_alimentaria === 'Sí') {
            total += 1;
            if (String(data.alimento_alergia || '').trim()) filled += 1;
            else missing.push('alimento que causa alergia o intolerancia');
        }

        return {
            percentage: total > 0 ? Math.round((filled / total) * 100) : 0,
            missingHint: missing.length ? formatMissingHint(missing) : null,
        };
    }, [data]);

    const progressCallback = useRef(onProgressChange);
    useEffect(() => { progressCallback.current = onProgressChange; }, [onProgressChange]);
    useEffect(() => {
        progressCallback.current?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    transform((form) => ({
        ...form,
        alimento_alergia: form.tiene_alergia_alimentaria === 'Sí' ? form.alimento_alergia : '',
        reaccion_alergia: form.tiene_alergia_alimentaria === 'Sí' ? form.reaccion_alergia : '',
        indicaciones_reaccion: form.tiene_alergia_alimentaria === 'Sí' ? form.indicaciones_reaccion : '',
        indicaciones_alimentarias: form.alimentacion_medica === 'Sí' ? form.indicaciones_alimentarias : '',
        // Una sola nota extra: se guarda aquí y no se duplica en necesidades.
        necesidades_comidas: '',
    }));

    const handleDietaChange = (chip) => {
        if (chip === 'Otra') {
            setDietaEsOtra(true);
            const current = String(data.especificar_dieta || '').trim();
            setData('especificar_dieta', DIETA_PRESETS.includes(current) ? '' : current);
            return;
        }

        setDietaEsOtra(false);
        setData('especificar_dieta', chip);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (processing) return;

        if (data.tiene_alergia_alimentaria !== 'Sí' && data.tiene_alergia_alimentaria !== 'No') {
            notifyMissingField(
                'tiene_alergia_alimentaria',
                'Falta una pregunta',
                `Indica si algún alimento le cae mal a ${firstName}.`
            );
            return;
        }

        if (data.tiene_alergia_alimentaria === 'Sí' && !String(data.alimento_alergia || '').trim()) {
            notifyMissingField('alimento_alergia', 'Falta un dato', 'Indica el alimento que le causa alergia o intolerancia.');
            return;
        }

        if (!String(data.especificar_dieta || '').trim()) {
            notifyMissingField(
                dietaChip === 'Otra' ? 'especificar_dieta_otra' : 'especificar_dieta',
                'Falta un dato',
                'Seleccione el tipo de alimentación de su hijo(a).'
            );
            return;
        }

        if (data.alimentacion_medica === 'Sí' && !data.indicaciones_alimentarias.trim()) {
            notifyMissingField('indicaciones_alimentarias', 'Falta un dato', 'Escriba las indicaciones alimentarias del médico.');
            return;
        }

        const tooLong = [
            data.alimento_alergia,
            data.reaccion_alergia,
            data.indicaciones_reaccion,
            data.indicaciones_alimentarias,
            data.alimento_evitar,
            data.especificar_dieta,
            data.restriccion_cultural,
        ].some((value) => String(value || '').length > 500)
            || String(data.detalle_preferencia_alimentaria || '').length > 1000;

        if (tooLong) {
            notifyMissingField(
                'detalle_preferencia_alimentaria',
                'Texto muy largo',
                'Revise las cajas de texto; alguna supera el límite permitido.'
            );
            return;
        }

        post(route('nutricion.ficha.store', hijo.id), {
            onSuccess: () => defaults(),
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['tiene_alergia_alimentaria'])) {
                    notifyMissingField(
                        'tiene_alergia_alimentaria',
                        'Falta una pregunta',
                        `Indica si algún alimento le cae mal a ${firstName}.`
                    );
                    return;
                }

                if (hasFormError(formErrors, ['alimento_alergia'])) {
                    notifyMissingField('alimento_alergia', 'Falta un dato', 'Indica el alimento que le causa alergia o intolerancia.');
                    return;
                }

                if (hasFormError(formErrors, ['especificar_dieta'])) {
                    notifyMissingField('especificar_dieta', 'Falta un dato', 'Seleccione el tipo de alimentación de su hijo(a).');
                    return;
                }

                if (hasFormError(formErrors, ['indicaciones_alimentarias'])) {
                    notifyMissingField('indicaciones_alimentarias', 'Revise las indicaciones', formErrors.indicaciones_alimentarias);
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const intoleranciaActiva = data.tiene_alergia_alimentaria === 'Sí';

    return (
        <FichaLayout
            hijo={hijo}
            onSubmit={handleSubmit}
            processing={processing}
        >
            <SectionCard
                icon={Apple}
                title="Alergias y alimentación"
            >
                <Field
                    label="¿Qué tipo de alimentación sigue su hijo(a)?"
                    htmlFor="especificar_dieta"
                    error={errors.especificar_dieta}
                >
                    <FormSelect
                        id="especificar_dieta"
                        value={dietaChip}
                        onChange={(e) => handleDietaChange(e.target.value)}
                    >
                        <option value="">Seleccionar</option>
                        {DIETA_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </FormSelect>
                </Field>

                {dietaChip === 'Otra' && (
                    <Field label="Especifique el tipo de alimentación" htmlFor="especificar_dieta_otra" error={errors.especificar_dieta}>
                        <FormInput
                            id="especificar_dieta_otra"
                            maxLength={500}
                            value={DIETA_PRESETS.includes(data.especificar_dieta) ? '' : data.especificar_dieta}
                            onChange={(e) => setData('especificar_dieta', e.target.value)}
                            placeholder="Ej. Sin cerdo"
                        />
                    </Field>
                )}
                <YesNoToggle
                    name="tiene_alergia_alimentaria"
                    question="¿Su hijo(a) tiene alguna alergia o intolerancia alimentaria?"
                    value={data.tiene_alergia_alimentaria}
                    onChange={(value) => {
                        setData({
                            ...data,
                            tiene_alergia_alimentaria: value,
                            alimento_alergia: value === 'No' ? '' : data.alimento_alergia,
                            reaccion_alergia: value === 'No' ? '' : data.reaccion_alergia,
                            indicaciones_reaccion: value === 'No' ? '' : data.indicaciones_reaccion,
                        });
                    }}
                />
                {errors.tiene_alergia_alimentaria && (
                    <p className="mt-1 text-base text-red-600">{errors.tiene_alergia_alimentaria}</p>
                )}

                {intoleranciaActiva && (

                    <Field
                        label="¿Qué alimento le causa alergia o intolerancia?"
                        htmlFor="alimento_alergia"
                        error={errors.alimento_alergia}
                    >
                        <FormInput
                            id="alimento_alergia"
                            maxLength={500}
                            value={data.alimento_alergia}
                            onChange={(e) => setData('alimento_alergia', e.target.value)}
                            placeholder="Indique el alimento o ingrediente"
                        />
                    </Field>
                )}

                <YesNoToggle
                    name="alimentacion_medica"
                    question="¿Necesita una alimentación especial por indicación médica?"
                    value={data.alimentacion_medica}
                    onChange={(value) => setData({
                        ...data,
                        alimentacion_medica: value,
                        indicaciones_alimentarias: value === 'No' ? '' : data.indicaciones_alimentarias,
                    })}
                />
                {errors.alimentacion_medica && <p className="mt-1 text-base text-red-600">{errors.alimentacion_medica}</p>}
                {data.alimentacion_medica === 'Sí' && (
                    <Field
                        label="¿Qué indicaciones alimentarias debemos tener en cuenta?"
                        htmlFor="indicaciones_alimentarias"
                        error={errors.indicaciones_alimentarias}
                    >
                        <FormTextarea
                            id="indicaciones_alimentarias"
                            rows="3"
                            maxLength={500}
                            value={data.indicaciones_alimentarias}
                            onChange={(e) => setData('indicaciones_alimentarias', e.target.value)}
                            placeholder="Indique las recomendaciones médicas"
                        />
                    </Field>
                )}
            </SectionCard>

            <SectionCard
                icon={Utensils}
                title="Preferencias y cuidados alimentarios"
                optional
            >
                <Field
                    label="¿Hay algún otro alimento que su hijo(a) prefiera evitar?"
                    htmlFor="alimento_evitar"
                    error={errors.alimento_evitar}
                >
                    <FormInput
                        id="alimento_evitar"
                            maxLength={500}
                        value={data.alimento_evitar}
                        onChange={(e) => setData('alimento_evitar', e.target.value)}
                        placeholder="Ej. Picante u otros alimentos"
                    />
                </Field>

                <Field
                    label="¿Necesita asistencia para alimentarse?"
                    htmlFor="detalle_preferencia_alimentaria"
                    error={errors.detalle_preferencia_alimentaria}
                >
                    <FormTextarea
                        id="detalle_preferencia_alimentaria"
                        maxLength={1000}
                        rows="3"
                        value={data.detalle_preferencia_alimentaria}
                        onChange={(e) => setData('detalle_preferencia_alimentaria', e.target.value)}
                        placeholder="Describa la asistencia necesaria"
                    />
                </Field>
            </SectionCard>

            <FormFooter
                processing={processing}
                saved={recentlySuccessful}
                dirty={isDirty}
                submitLabel="Guardar ficha nutricional"
            />
        </FichaLayout>
    );
}
