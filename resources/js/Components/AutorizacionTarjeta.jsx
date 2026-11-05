const BADGE = {
    pendiente: 'bg-[#fde7d6] text-[#9a3412]',
    autorizado: 'bg-emerald-100 text-emerald-800',
    no_autorizado: 'bg-rose-100 text-rose-800',
};

const ETIQUETA = {
    pendiente: 'Pendiente',
    autorizado: 'Autorizado',
    no_autorizado: 'No autorizado',
};

export const claseTextoAutorizacion = 'text-[17px] leading-7 text-slate-800 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_h2]:mb-2 [&_h2]:mt-1 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-slate-950 [&_h3]:mb-1 [&_h3]:mt-2 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-950 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_strong]:font-bold';

export function AutorizacionCuerpo({ html }) {
    if (!html) {
        return <p className="text-slate-500">El texto que leerá el padre.</p>;
    }

    return <div className={claseTextoAutorizacion} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function AutorizacionTarjeta({
    titulo,
    estado = 'pendiente',
    alumno,
    documento,
    apoderado,
    parentesco,
    html,
    declaracion,
    siNoAutoriza,
    tituloTexto = 'Condiciones de la actividad',
    tituloBloque = 'Autorización del apoderado',
    prefijoSiNo = 'Si no autorizas',
    etiquetaEstado,
    children,
}) {
    return (
        <article className="rounded-[28px] border border-slate-200 bg-white px-5 py-6 shadow-sm sm:px-6">
            <p className="text-[11px] font-bold tracking-[0.18em] text-slate-900">VIAJES ROXANA</p>
            <div className="mt-3 flex items-start justify-between gap-3">
                <h2 className="text-[1.65rem] font-bold leading-tight text-slate-950">{titulo || 'Título'}</h2>
                <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${BADGE[estado] || BADGE.pendiente}`}>
                    {etiquetaEstado || ETIQUETA[estado] || 'Pendiente'}
                </span>
            </div>
            <p className="mt-4 text-base text-slate-600">
                Alumno: <span className="font-medium text-slate-900">{alumno}</span>
            </p>
            {documento ? <p className="mt-1 text-sm text-slate-500">Documento: {documento}</p> : null}
            {apoderado ? (
                <p className="mt-1 text-base text-slate-600">
                    Apoderado: <span className="font-medium text-slate-900">{apoderado}</span>
                    {parentesco ? <span className="text-slate-500"> · {parentesco}</span> : null}
                </p>
            ) : null}
            <hr className="my-4 border-slate-200" />
            <h3 className="text-lg font-bold text-slate-950">{tituloTexto}</h3>
            <div className="mt-3 rounded-2xl bg-[#f4f5f7] px-4 py-4">
                <AutorizacionCuerpo html={html} />
            </div>
            <h3 className="mt-6 text-lg font-bold text-slate-950">{tituloBloque}</h3>
            {declaracion ? <p className="mt-2 text-lg leading-7 text-slate-800">{declaracion}</p> : null}
            {siNoAutoriza ? <p className="mt-3 text-lg leading-7 text-slate-800">{prefijoSiNo}: {siNoAutoriza}</p> : null}
            {children}
        </article>
    );
}
