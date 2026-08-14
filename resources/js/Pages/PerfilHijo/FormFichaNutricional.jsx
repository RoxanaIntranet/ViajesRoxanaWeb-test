import { useEffect, useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import {
    Field,
    FormCard,
    FormFooter,
    FormInput,
    YesNoToggle,
} from '@/Pages/PerfilHijo/formUi';
import {
    formatMissingHint,
    hasFormError,
    notifyError,
    notifyFichaNutricionSaved,
    notifySaveFailed,
} from '@/Pages/PerfilHijo/utils';

export default function FormFichaNutricional({ nutricionFicha, hijo, onProgressChange }) {
    const { data, setData, post, processing, errors } = useForm({
        peso: nutricionFicha?.peso || '',
        talla: nutricionFicha?.talla || '',
        tiene_alergia_alimentaria: nutricionFicha?.tiene_alergia_alimentaria || '',
        alimento_alergia: nutricionFicha?.alimento_alergia || '',
        reaccion_alergia: nutricionFicha?.reaccion_alergia || '',
        alimento_evitar: nutricionFicha?.alimento_evitar || '',
        especificar_dieta: nutricionFicha?.especificar_dieta || '',
        detalle_preferencia_alimentaria: nutricionFicha?.detalle_preferencia_alimentaria || '',
        restriccion_cultural: nutricionFicha?.restriccion_cultural || '',
        necesidades_comidas: nutricionFicha?.necesidades_comidas || '',
    });

    const { percentage, missingHint } = useMemo(() => {
        const missing = [];
        let total = 2;
        let filled = 0;

        if (data.tiene_alergia_alimentaria === 'Sí' || data.tiene_alergia_alimentaria === 'No') filled += 1;
        else missing.push('intolerancia alimentaria');

        if (String(data.especificar_dieta || '').trim() !== '') filled += 1;
        else missing.push('tipo de alimentación');

        if (data.tiene_alergia_alimentaria === 'Sí') {
            total += 2;
            if (data.alimento_alergia) filled += 1;
            else missing.push('tipo de intolerancia');
            if (data.reaccion_alergia) filled += 1;
            else missing.push('indicaciones');
        }

        return {
            percentage: total > 0 ? Math.round((filled / total) * 100) : 0,
            missingHint: formatMissingHint(missing),
        };
    }, [data]);

    useEffect(() => {
        onProgressChange?.({ percentage, missingHint });
    }, [percentage, missingHint]);

    const handleSubmit = (e) => {
        e.preventDefault();

        if (data.tiene_alergia_alimentaria !== 'Sí' && data.tiene_alergia_alimentaria !== 'No') {
            notifyError(
                'Faltan preguntas por responder',
                'Indica si tiene alguna intolerancia alimentaria antes de guardar.'
            );
            return;
        }

        if (!String(data.especificar_dieta || '').trim()) {
            notifyError(
                'Faltan datos obligatorios',
                'Completa el tipo de alimentación antes de guardar los cambios.'
            );
            return;
        }

        if (
            data.tiene_alergia_alimentaria === 'Sí'
            && (!String(data.alimento_alergia || '').trim() || !String(data.reaccion_alergia || '').trim())
        ) {
            notifyError(
                'Especificación requerida',
                'Seleccionaste una opción que requiere detalle; completa el campo de texto correspondiente.'
            );
            return;
        }

        const tooLong = [
            data.alimento_alergia,
            data.reaccion_alergia,
            data.alimento_evitar,
            data.especificar_dieta,
            data.restriccion_cultural,
            data.necesidades_comidas,
        ].some((value) => String(value || '').length > 500)
            || String(data.detalle_preferencia_alimentaria || '').length > 1000;

        if (tooLong) {
            notifyError(
                'Texto demasiado largo',
                'Revisa los campos de texto; alguno supera el límite de caracteres permitido.'
            );
            return;
        }

        post(route('nutricion.ficha.store', hijo.id), {
            onSuccess: () => notifyFichaNutricionSaved(),
            onError: (formErrors) => {
                if (hasFormError(formErrors, ['tiene_alergia_alimentaria'])) {
                    notifyError(
                        'Faltan preguntas por responder',
                        'Indica si tiene alguna intolerancia alimentaria antes de guardar.'
                    );
                    return;
                }

                if (hasFormError(formErrors, ['alimento_alergia', 'reaccion_alergia'])) {
                    notifyError(
                        'Especificación requerida',
                        'Seleccionaste una opción que requiere detalle; completa el campo de texto correspondiente.'
                    );
                    return;
                }

                notifySaveFailed();
            },
        });
    };

    const intoleranciaActiva = data.tiene_alergia_alimentaria === 'Sí';

    return (
        <form onSubmit={handleSubmit}>
            <FormCard>
                {/* Una sola grilla: cada fila alinea un campo izquierdo con uno derecho. */}
                <div className="grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-2 lg:items-stretch">
                    <h3 className="order-1 text-lg font-bold text-gray-900">
                        Alimentación e intolerancias
                    </h3>
                    <h3 className="order-6 text-lg font-bold text-gray-900 lg:order-2">
                        Preferencias y necesidades
                    </h3>

                    <div className="order-2 lg:order-3">
                        <YesNoToggle
                            question="¿Tiene alguna intolerancia alimentaria?"
                            value={data.tiene_alergia_alimentaria}
                            onChange={(value) => {
                                setData({
                                    ...data,
                                    tiene_alergia_alimentaria: value,
                                    alimento_alergia: value === 'No' ? '' : data.alimento_alergia,
                                    reaccion_alergia: value === 'No' ? '' : data.reaccion_alergia,
                                });
                            }}
                        />
                        {errors.tiene_alergia_alimentaria && (
                            <p className="mt-1 text-sm text-red-600">{errors.tiene_alergia_alimentaria}</p>
                        )}
                    </div>

                    <Field
                        label="Restricción cultural o religiosa"
                        htmlFor="restriccion_cultural"
                        optional
                        error={errors.restriccion_cultural}
                        className="order-7 lg:order-4"
                    >
                        <FormInput
                            id="restriccion_cultural"
                            value={data.restriccion_cultural}
                            onChange={(e) => setData('restriccion_cultural', e.target.value)}
                            placeholder="Ej. Sin cerdo, comida halal o kosher"
                        />
                    </Field>

                    {intoleranciaActiva && (
                        <Field
                            label="Tipo de intolerancia"
                            htmlFor="alimento_alergia"
                            error={errors.alimento_alergia}
                            className="order-3 lg:order-5"
                        >
                            <FormInput
                                id="alimento_alergia"
                                value={data.alimento_alergia}
                                onChange={(e) => setData('alimento_alergia', e.target.value)}
                                placeholder="Ej. Lactosa, gluten o fructosa"
                            />
                        </Field>
                    )}

                    <Field
                        label="Alimentos que evita"
                        htmlFor="alimento_evitar"
                        optional
                        error={errors.alimento_evitar}
                        className="order-8 lg:order-6"
                    >
                        <FormInput
                            id="alimento_evitar"
                            value={data.alimento_evitar}
                            onChange={(e) => setData('alimento_evitar', e.target.value)}
                            placeholder="Ej. Picante, mariscos o lácteos"
                        />
                    </Field>

                    {intoleranciaActiva && (
                        <Field
                            label="Indicaciones"
                            htmlFor="reaccion_alergia"
                            error={errors.reaccion_alergia}
                            className="order-4 lg:order-7"
                        >
                            <FormInput
                                id="reaccion_alergia"
                                value={data.reaccion_alergia}
                                onChange={(e) => setData('reaccion_alergia', e.target.value)}
                                placeholder="Describe qué debe evitar"
                            />
                        </Field>
                    )}

                    <Field
                        label="Necesidades durante las comidas"
                        htmlFor="necesidades_comidas"
                        optional
                        hint="Horarios regulares, apoyo durante las comidas u otra."
                        error={errors.necesidades_comidas}
                        className="order-9 lg:order-8"
                    >
                        <FormInput
                            id="necesidades_comidas"
                            value={data.necesidades_comidas}
                            onChange={(e) => setData('necesidades_comidas', e.target.value)}
                            placeholder="Ej. Horarios fijos o apoyo al comer"
                        />
                    </Field>

                    <Field
                        label="Tipo de alimentación"
                        htmlFor="especificar_dieta"
                        hint="Omnívora, vegetariana, vegana u otra."
                        error={errors.especificar_dieta}
                        className="order-5 lg:order-9"
                    >
                        <FormInput
                            id="especificar_dieta"
                            value={data.especificar_dieta}
                            onChange={(e) => setData('especificar_dieta', e.target.value)}
                            placeholder="Ej. Omnívora, vegetariana o vegana"
                        />
                    </Field>

                    <Field
                        label="Indicaciones nutricionales adicionales"
                        htmlFor="detalle_preferencia_alimentaria"
                        optional
                        hint="Incluye únicamente información que no hayas registrado antes."
                        error={errors.detalle_preferencia_alimentaria}
                        className="order-10 lg:order-10"
                    >
                        <FormInput
                            id="detalle_preferencia_alimentaria"
                            value={data.detalle_preferencia_alimentaria}
                            onChange={(e) => setData('detalle_preferencia_alimentaria', e.target.value)}
                            placeholder="Escribe una indicación importante"
                        />
                    </Field>
                </div>
            </FormCard>

            <FormFooter updatedAt={nutricionFicha?.updated_at} processing={processing} />
        </form>
    );
}
