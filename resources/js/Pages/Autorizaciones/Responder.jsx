import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import AutorizacionTarjeta from '@/Components/AutorizacionTarjeta';

const MOTIVOS = {
    cerrada: 'Esta autorización ya no admite respuestas.',
    plazo: 'El plazo para responder ya terminó.',
    version: 'Esta información cambió. Lee la nueva antes de responder.',
};

const pill = 'min-h-14 w-full rounded-full px-4 text-lg font-semibold transition disabled:cursor-not-allowed';

export default function Responder({ autorizacion }) {
    const { flash } = usePage().props;
    const [leido, setLeido] = useState(false);
    const [abrioDocumento, setAbrioDocumento] = useState(Boolean(autorizacion.anexo_visto));
    const [abriendo, setAbriendo] = useState(false);
    const [errorAnexo, setErrorAnexo] = useState('');
    const [decision, setDecision] = useState('');
    const [code, setCode] = useState('');
    const [enviandoCodigo, setEnviandoCodigo] = useState(false);
    const [destino, setDestino] = useState('');
    const [errorCodigo, setErrorCodigo] = useState('');
    const confirmar = useForm({
        decision: '',
        code: '',
        leyo: false,
        declaracion: autorizacion.declaracion,
        casilla: autorizacion.casilla,
    });

    const pedirCodigo = async (channel) => {
        setEnviandoCodigo(true);
        setErrorCodigo('');
        try {
            const response = await fetch(route('mis-autorizaciones.codigo', autorizacion.respuesta_id), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ channel }),
            });
            const data = await response.json();
            if (!response.ok) {
                setErrorCodigo(data?.errors?.channel?.[0] || data?.message || 'No se pudo enviar el código.');
                return;
            }
            setDestino(data.destination || '');
        } catch {
            setErrorCodigo('No se pudo enviar el código. Inténtalo otra vez.');
        } finally {
            setEnviandoCodigo(false);
        }
    };

    const enviarRespuesta = (event) => {
        event.preventDefault();
        confirmar.transform(() => ({
            decision,
            code,
            leyo: true,
            declaracion: autorizacion.declaracion,
            casilla: autorizacion.casilla,
        }));
        confirmar.post(route('mis-autorizaciones.confirmar', autorizacion.respuesta_id));
    };

    const puedeMarcar = !autorizacion.anexo || abrioDocumento;

    const abrirDocumento = async () => {
        if (!autorizacion.anexo?.url) {
            return;
        }

        setAbriendo(true);
        setErrorAnexo('');
        const ventana = window.open('', '_blank');

        try {
            const response = await fetch(autorizacion.anexo.url, {
                credentials: 'same-origin',
                headers: { Accept: 'application/pdf' },
            });

            if (!response.ok) {
                ventana?.close();
                setErrorAnexo('No se pudo abrir el documento. Inténtalo otra vez.');
                return;
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            if (ventana) {
                ventana.location = url;
            } else {
                const enlace = document.createElement('a');
                enlace.href = url;
                enlace.target = '_blank';
                enlace.rel = 'noopener';
                document.body.appendChild(enlace);
                enlace.click();
                enlace.remove();
            }

            setAbrioDocumento(true);
        } catch {
            ventana?.close();
            setErrorAnexo('No se pudo abrir el documento. Inténtalo otra vez.');
        } finally {
            setAbriendo(false);
        }
    };

    const respondida = autorizacion.estado !== 'pendiente';
    const eliminaCuenta = autorizacion.finalidad === 'eliminar_cuenta';
    const botonSi = autorizacion.boton_si || 'Autorizar participación';
    const botonNo = autorizacion.boton_no || 'No autorizo la participación';
    const confirmacion = (autorizacion.confirmacion || '')
        .replaceAll('{apoderado}', autorizacion.apoderado || 'tu cuenta')
        .replaceAll('{hijo}', autorizacion.hijo_nombre || 'tu hijo');

    return (
        <>
            <Head title={autorizacion.titulo} />
            <div className="min-h-screen bg-[#f3f4f6] text-slate-900">
                <main className="mx-auto max-w-lg px-4 py-6 pb-16">
                    <Link href="/" className="mb-4 inline-block text-sm font-semibold text-slate-500">Volver al inicio</Link>
                    {flash?.success && <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-lg font-semibold text-emerald-800">{flash.success}</p>}
                    <AutorizacionTarjeta
                        titulo={autorizacion.titulo}
                        estado={autorizacion.estado}
                        alumno={autorizacion.hijo_nombre}
                        documento={autorizacion.documento}
                        apoderado={autorizacion.apoderado}
                        parentesco={autorizacion.parentesco}
                        html={autorizacion.detalle_html}
                        declaracion={autorizacion.declaracion}
                        siNoAutoriza={autorizacion.si_no_autoriza}
                        tituloTexto={autorizacion.titulo_texto}
                        tituloBloque={autorizacion.titulo_bloque}
                        prefijoSiNo={autorizacion.prefijo_si_no}
                        etiquetaEstado={autorizacion.respuesta}
                    >
                        {respondida ? (
                            <div className="mt-5">
                                <p className="text-lg leading-7">Quedó registrado el {autorizacion.confirmado_en} (hora de Perú).</p>
                                {autorizacion.codigo && <p className="mt-1 text-slate-600">Comprobante {autorizacion.codigo}</p>}
                                {autorizacion.comprobante_url && (
                                    <a href={autorizacion.comprobante_url} className={`${pill} mt-4 flex items-center justify-center bg-[#1f2937] text-white`}>Descargar comprobante</a>
                                )}
                            </div>
                        ) : (
                            <div className="mt-5">
                                {autorizacion.motivo && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-950">{MOTIVOS[autorizacion.motivo] || 'Ahora no puedes responder.'}</p>}
                                {autorizacion.nueva_respuesta_id && (
                                    <Link href={route('mis-autorizaciones.show', autorizacion.nueva_respuesta_id)} className={`${pill} mt-3 flex items-center justify-center bg-[#1f2937] text-white`}>Leer la información nueva</Link>
                                )}

                                {autorizacion.puede_responder && (
                                    <>
                                        {autorizacion.anexo && (
                                            <div className="mb-4">
                                                <p className="text-lg leading-7">Abre el documento en tu celular. No hace falta imprimirlo ni enviarlo de vuelta.</p>
                                                <button type="button" disabled={abriendo} onClick={abrirDocumento} className={`${pill} mt-3 bg-[#1f2937] text-white disabled:opacity-50`}>
                                                    {abriendo ? 'Abriendo…' : abrioDocumento ? 'Volver a abrir el documento' : 'Abrir el documento'}
                                                </button>
                                                <p className="mt-2 text-base text-slate-600">{autorizacion.anexo.nombre}</p>
                                                {errorAnexo && <p className="mt-2 text-base font-semibold text-red-700">{errorAnexo}</p>}
                                                {!abrioDocumento && <p className="mt-2 text-base text-slate-600">Cuando lo abras, podrás marcar que lo leíste.</p>}
                                            </div>
                                        )}
                                        <label className={`mt-1 flex items-start gap-3 text-lg font-semibold leading-7 ${puedeMarcar ? '' : 'text-slate-400'}`}>
                                            <input
                                                type="checkbox"
                                                className="mt-1 h-6 w-6 rounded-full border-slate-300 text-slate-900 focus:ring-slate-400"
                                                checked={leido}
                                                disabled={!puedeMarcar}
                                                onChange={(event) => {
                                                    setLeido(event.target.checked);
                                                    if (!event.target.checked) {
                                                        setDecision('');
                                                    }
                                                }}
                                            />
                                            {autorizacion.casilla}
                                        </label>
                                        <div className="mt-4 grid gap-3">
                                            <button
                                                type="button"
                                                aria-pressed={decision === 'autorizado'}
                                                disabled={!leido}
                                                onClick={() => setDecision('autorizado')}
                                                className={`${pill} ${!leido ? 'bg-[#eceff3] text-slate-400' : decision === 'autorizado' ? 'bg-[#111827] text-white ring-4 ring-slate-200' : 'bg-[#1f2937] text-white'}`}
                                            >
                                                {botonSi}
                                            </button>
                                            {!eliminaCuenta && (
                                                <button
                                                    type="button"
                                                    aria-pressed={decision === 'no_autorizado'}
                                                    disabled={!leido}
                                                    onClick={() => setDecision('no_autorizado')}
                                                    className={`${pill} border ${!leido ? 'border-slate-200 bg-white text-slate-400' : decision === 'no_autorizado' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-900'}`}
                                                >
                                                    {botonNo}
                                                </button>
                                            )}
                                        </div>

                                        {decision && (
                                            <form onSubmit={enviarRespuesta} className="mt-5 border-t border-slate-200 pt-5">
                                                {eliminaCuenta ? (
                                                    <div className="rounded-2xl bg-amber-50 px-4 py-3 text-lg leading-7 text-amber-950">
                                                        <p className="font-bold">Confirmación</p>
                                                        <p className="mt-1">{confirmacion}</p>
                                                    </div>
                                                ) : (
                                                    <p className="text-lg font-semibold">
                                                        Elegiste: {decision === 'autorizado' ? botonSi : botonNo}
                                                    </p>
                                                )}
                                                <h2 className="mt-4 text-xl font-bold">{eliminaCuenta ? 'Confirma la eliminación' : 'Confirma que eres tú'}</h2>
                                                <p className="mt-1 text-lg leading-7">Te enviamos un código de 6 números. Sin ese código {eliminaCuenta ? 'la eliminación no queda registrada.' : 'la respuesta no queda guardada.'}</p>
                                                <div className="mt-3 grid gap-2">
                                                    {autorizacion.canales.whatsapp && <button type="button" disabled={enviandoCodigo} onClick={() => pedirCodigo('whatsapp')} className="min-h-12 rounded-full bg-emerald-600 px-4 font-semibold text-white disabled:opacity-50">Enviar por WhatsApp</button>}
                                                    {autorizacion.canales.email && <button type="button" disabled={enviandoCodigo} onClick={() => pedirCodigo('email')} className="min-h-12 rounded-full border border-slate-300 bg-white px-4 font-semibold text-slate-800 disabled:opacity-50">Enviar por correo</button>}
                                                </div>
                                                {destino && <p className="mt-3 text-base">Enviamos el código a {destino}.</p>}
                                                {errorCodigo && <p className="mt-3 text-base font-semibold text-red-700">{errorCodigo}</p>}
                                                <label className="mt-4 block text-lg font-semibold">
                                                    Código
                                                    <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="mt-1 w-full rounded-2xl border-slate-300 text-center text-3xl tracking-[0.4em]" />
                                                </label>
                                                {confirmar.errors.code && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.code}</p>}
                                                {confirmar.errors.decision && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.decision}</p>}
                                                {confirmar.errors.leyo && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.leyo}</p>}
                                                {confirmar.errors.declaracion && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.declaracion}</p>}
                                                {confirmar.errors.casilla && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.casilla}</p>}
                                                <button disabled={confirmar.processing || code.length !== 6} className={`${pill} mt-4 bg-[#1f2937] text-white disabled:bg-[#eceff3] disabled:text-slate-400`}>
                                                    {confirmar.processing ? 'Guardando…' : (autorizacion.boton_confirmar || 'Confirmar respuesta')}
                                                </button>
                                            </form>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </AutorizacionTarjeta>
                </main>
            </div>
        </>
    );
}
