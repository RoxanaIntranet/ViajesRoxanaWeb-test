import { useEffect, useRef, useState } from 'react';

function Boton({ children, label, onClick }) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
            {children}
        </button>
    );
}

export default function AutorizacionEditor({ value, onChange }) {
    const editor = useRef(null);
    const [vacio, setVacio] = useState(!value);

    useEffect(() => {
        const nodo = editor.current;

        if (!nodo || document.activeElement === nodo) {
            return;
        }

        const siguiente = value || '';

        if (nodo.innerHTML !== siguiente) {
            nodo.innerHTML = siguiente;
            setVacio(nodo.innerText.trim() === '');
        }
    }, [value]);

    const emitir = () => {
        const nodo = editor.current;

        if (!nodo) {
            return;
        }

        const texto = nodo.innerText.replace(/\u00a0/g, ' ').trim();
        setVacio(texto === '');
        onChange(texto === '' ? '' : nodo.innerHTML);
    };

    const aplicar = (comando, argumento = null) => {
        editor.current?.focus();
        // Sin esto el navegador usa style="font-weight" y el servidor lo borra.
        // Con etiquetas, la negrita llega igual a la pantalla del padre y al PDF.
        document.execCommand('styleWithCSS', false, false);
        document.execCommand(comando, false, argumento);
        emitir();
    };

    const bloque = (etiqueta) => {
        aplicar('formatBlock', etiqueta);
        const actual = document.queryCommandValue('formatBlock');

        if (actual && actual.toLowerCase() !== etiqueta.toLowerCase()) {
            aplicar('formatBlock', `<${etiqueta}>`);
        }
    };

    return (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-300 bg-white">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-2 py-2">
                <Boton label="Negrita" onClick={() => aplicar('bold')}><span className="font-bold">B</span></Boton>
                <Boton label="Cursiva" onClick={() => aplicar('italic')}><span className="italic">I</span></Boton>
                <Boton label="Subrayado" onClick={() => aplicar('underline')}><span className="underline">U</span></Boton>
                <Boton label="Título grande" onClick={() => bloque('h2')}>Grande</Boton>
                <Boton label="Título mediano" onClick={() => bloque('h3')}>Mediano</Boton>
                <Boton label="Texto normal" onClick={() => bloque('p')}>Normal</Boton>
                <Boton label="Lista con viñetas" onClick={() => aplicar('insertUnorderedList')}>Viñetas</Boton>
                <Boton label="Lista numerada" onClick={() => aplicar('insertOrderedList')}>Números</Boton>
            </div>
            <div className="relative">
                {vacio && (
                    <p className="pointer-events-none absolute left-3 top-3 text-slate-400">
                        Sábado 15, de 9:00 a.m. a 12:00 m. Dura 3 horas.
                    </p>
                )}
                <div
                    ref={editor}
                    role="textbox"
                    aria-multiline="true"
                    aria-label="Texto de la autorización"
                    contentEditable
                    suppressContentEditableWarning
                    onInput={emitir}
                    onDrop={(event) => event.preventDefault()}
                    onPaste={(event) => {
                        const archivos = [...(event.clipboardData?.items || [])].some((item) => item.kind === 'file');

                        if (archivos) {
                            event.preventDefault();
                        }
                    }}
                    className="min-h-40 px-3 py-3 text-lg leading-7 text-slate-900 outline-none [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:text-xl [&_h3]:font-bold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                />
            </div>
        </div>
    );
}
