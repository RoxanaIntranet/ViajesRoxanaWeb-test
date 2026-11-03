import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';

const MOTIVOS = {
    cerrada: 'Esta autorización ya no admite respuestas.',
    plazo: 'El plazo para responder ya terminó.',
    version: 'Esta información cambió. Lee la nueva antes de responder.',
};

export default function Responder({ autorizacion }) {
    const { flash } = usePage().props;
    const [leido, setLeido] = useState(false);
    const [decision, setDecision] = useState('');
    const [code, setCode] = useState('');
    const [enviandoCodigo, setEnviandoCodigo] = useState(false);
    const [destino, setDestino] = useState('');
    const [errorCodigo, setErrorCodigo] = useState('');
    const confirmar = useForm({ decision: '', code: '', leyo: false });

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
        confirmar.transform(() => ({ decision, code, leyo: true }));
        confirmar.post(route('mis-autorizaciones.confirmar', autorizacion.respuesta_id));
    };

    const respondida = autorizacion.estado !== 'pendiente';

    return (
        <>
            <Head title={autorizacion.titulo} />
            <div className="min-h-screen bg-[#fff1f2] text-slate-900">
                <header className="bg-[#d52e27] text-white">
                    <div className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
                        <Link href="/" className="text-sm font-semibold">Volver al inicio</Link>
                        <img src="/imgs/logo-roxana-blanco.png" alt="Viajes Roxana" className="h-10 w-auto" />
                    </div>
                </header>
                <main className="mx-auto max-w-xl px-4 py-6 pb-16">
                    <p className="text-sm font-bold uppercase tracking-wide text-[#9b2025]">Para {autorizacion.hijo_nombre}</p>
                    <h1 className="mt-1 text-3xl font-bold leading-tight">{autorizacion.titulo}</h1>

                    {flash?.success && <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-lg font-semibold text-emerald-800">{flash.success}</p>}

                    <p className="mt-4 whitespace-pre-line rounded-2xl bg-white p-4 text-lg leading-7 shadow-sm">{autorizacion.detalle}</p>

                    {respondida ? (
                        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
                            <p className="text-2xl font-bold">{autorizacion.respuesta}</p>
                            <p className="mt-2 text-lg">Quedó registrado el {autorizacion.confirmado_en} (hora de Perú).</p>
                            {autorizacion.codigo && <p className="mt-1 text-slate-600">Comprobante {autorizacion.codigo}</p>}
                            {autorizacion.comprobante_url && (
                                <a href={autorizacion.comprobante_url} className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-[#b9272d] px-4 text-lg font-bold text-white">Descargar comprobante</a>
                            )}
                        </section>
                    ) : (
                        <section className="mt-6">
                            {autorizacion.motivo && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-950">{MOTIVOS[autorizacion.motivo] || 'Ahora no puedes responder.'}</p>}
                            {autorizacion.nueva_respuesta_id && (
                                <Link href={route('mis-autorizaciones.show', autorizacion.nueva_respuesta_id)} className="mt-3 flex min-h-14 items-center justify-center rounded-xl bg-[#b9272d] px-4 text-lg font-bold text-white">Leer la información nueva</Link>
                            )}

                            {autorizacion.puede_responder && (
                                <>
                                    {autorizacion.si_no_autoriza && <p className="rounded-2xl bg-white px-4 py-3 text-lg leading-7 shadow-sm">Si dices que no: {autorizacion.si_no_autoriza}</p>}
                                    <label className="mt-4 flex min-h-14 items-center gap-3 text-lg font-semibold">
                                        <input type="checkbox" className="h-6 w-6" checked={leido} onChange={(event) => { setLeido(event.target.checked); if (!event.target.checked) setDecision(''); }} />
                                        Leí esta información.
                                    </label>
                                    <div className="mt-4 grid gap-3">
                                        <button
                                            type="button"
                                            aria-pressed={decision === 'autorizado'}
                                            disabled={!leido}
                                            onClick={() => setDecision('autorizado')}
                                            className={`min-h-14 rounded-xl px-4 text-lg font-bold text-white transition disabled:opacity-40 ${decision === 'autorizado' ? 'bg-[#7f161b] ring-4 ring-[#b9272d] ring-offset-2 ring-offset-[#fff1f2]' : decision ? 'bg-[#b9272d]/40' : 'bg-[#b9272d]'}`}
                                        >
                                            {decision === 'autorizado' ? '✓ Sí, autorizo' : 'Sí, autorizo'}
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={decision === 'no_autorizado'}
                                            disabled={!leido}
                                            onClick={() => setDecision('no_autorizado')}
                                            className={`min-h-14 rounded-xl border-2 px-4 text-lg font-bold transition disabled:opacity-40 ${decision === 'no_autorizado' ? 'border-[#7f161b] bg-[#7f161b] text-white ring-4 ring-[#b9272d] ring-offset-2 ring-offset-[#fff1f2]' : 'border-[#b9272d] bg-white text-[#9b2025]'} ${decision === 'autorizado' ? 'opacity-45' : ''}`}
                                        >
                                            {decision === 'no_autorizado' ? '✓ No autorizo' : 'No autorizo'}
                                        </button>
                                    </div>

                                    {decision && (
                                        <form onSubmit={enviarRespuesta} className="mt-5 rounded-2xl bg-white p-4 shadow-sm">
                                            <p className={`rounded-xl px-4 py-3 text-lg font-bold ${decision === 'autorizado' ? 'bg-[#7f161b] text-white' : 'bg-[#fff1f2] text-[#7f161b] ring-2 ring-[#b9272d]'}`}>
                                                Elegiste: {decision === 'autorizado' ? 'Sí, autorizo' : 'No autorizo'}
                                            </p>
                                            <h2 className="mt-4 text-xl font-bold">Confirma que eres tú</h2>
                                            <p className="mt-1 text-lg leading-7">Te enviamos un código de 6 números. No se guarda la respuesta sin ese código.</p>
                                            <div className="mt-3 grid gap-2">
                                                {autorizacion.canales.whatsapp && <button type="button" disabled={enviandoCodigo} onClick={() => pedirCodigo('whatsapp')} className="min-h-12 rounded-xl bg-emerald-600 px-4 font-bold text-white disabled:opacity-50">Enviar por WhatsApp</button>}
                                                {autorizacion.canales.email && <button type="button" disabled={enviandoCodigo} onClick={() => pedirCodigo('email')} className="min-h-12 rounded-xl border border-slate-300 px-4 font-bold text-slate-800 disabled:opacity-50">Enviar por correo</button>}
                                            </div>
                                            {destino && <p className="mt-3 text-base">Enviamos el código a {destino}.</p>}
                                            {errorCodigo && <p className="mt-3 text-base font-semibold text-red-700">{errorCodigo}</p>}
                                            <label className="mt-4 block text-lg font-semibold">
                                                Código
                                                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="mt-1 w-full rounded-xl border-slate-300 text-center text-3xl tracking-[0.4em]" />
                                            </label>
                                            {confirmar.errors.code && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.code}</p>}
                                            {confirmar.errors.decision && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.decision}</p>}
                                            {confirmar.errors.leyo && <p className="mt-2 text-base font-semibold text-red-700">{confirmar.errors.leyo}</p>}
                                            <button disabled={confirmar.processing || code.length !== 6} className="mt-4 min-h-14 w-full rounded-xl bg-[#b9272d] text-lg font-bold text-white disabled:opacity-40">
                                                {confirmar.processing ? 'Guardando…' : (decision === 'autorizado' ? 'Confirmar: Sí, autorizo' : 'Confirmar: No autorizo')}
                                            </button>
                                        </form>
                                    )}
                                </>
                            )}
                        </section>
                    )}
                </main>
            </div>
        </>
    );
}
