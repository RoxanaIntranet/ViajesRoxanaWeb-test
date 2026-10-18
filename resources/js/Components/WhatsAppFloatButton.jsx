import { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';

/** Soporte flotante global disponible en todas las pantallas. */
export default function WhatsAppFloatButton() {
    const { props, url } = usePage();
    const phone = props.whatsapp_contact_phone;
    const [closed, setClosed] = useState(false);
    const [helpVisible, setHelpVisible] = useState(true);
    const [position, setPosition] = useState(null);
    const drag = useRef(null);

    useEffect(() => {
        setClosed(false);
        setHelpVisible(true);
    }, [url]);

    useEffect(() => {
        const isWhatsAppInteraction = (target) => (
            target instanceof Element && target.closest('[data-whatsapp-float]')
        );
        const hideAfterControlClick = (event) => {
            if (!(event.target instanceof Element) || isWhatsAppInteraction(event.target)) return;

            const control = event.target.closest(
                'button, a, [role="button"], input[type="button"], input[type="submit"]',
            );

            if (control) setHelpVisible(false);
        };
        const hideAfterFieldChange = (event) => {
            if (!isWhatsAppInteraction(event.target)) setHelpVisible(false);
        };

        document.addEventListener('click', hideAfterControlClick);
        document.addEventListener('input', hideAfterFieldChange);
        document.addEventListener('change', hideAfterFieldChange);

        return () => {
            document.removeEventListener('click', hideAfterControlClick);
            document.removeEventListener('input', hideAfterFieldChange);
            document.removeEventListener('change', hideAfterFieldChange);
        };
    }, []);

    if (!phone || closed) {
        return null;
    }

    const href = `https://wa.me/${phone}?text=${encodeURIComponent(
        'Hola, necesito ayuda con la intranet de Viajes Roxana.',
    )}`;

    const startDrag = (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        drag.current = {
            pointerId: event.pointerId,
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top,
            startLeft: rect.left,
            startTop: rect.top,
            moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const moveDrag = (event) => {
        if (!drag.current || drag.current.pointerId !== event.pointerId) return;
        const width = event.currentTarget.offsetWidth;
        const height = event.currentTarget.offsetHeight;
        const left = Math.min(Math.max(8, event.clientX - drag.current.offsetX), window.innerWidth - width - 8);
        const top = Math.min(Math.max(8, event.clientY - drag.current.offsetY), window.innerHeight - height - 8);
        const moved = drag.current.moved
            || Math.abs(left - drag.current.startLeft) > 5
            || Math.abs(top - drag.current.startTop) > 5;
        drag.current.moved = moved;
        if (moved) setHelpVisible(false);
        setPosition({ left, top });
    };

    const endDrag = (event) => {
        if (!drag.current) return;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        setTimeout(() => { drag.current = null; }, 0);
    };

    return (
        <div
            data-whatsapp-float
            className={`fixed z-40 max-w-[calc(100vw-1rem)] touch-none select-none ${position ? '' : 'bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 sm:bottom-6 sm:right-6'}`}
            style={position ?? undefined}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDragStart={(event) => event.preventDefault()}
        >
            <div className="relative flex w-[140px] flex-col items-center pb-2 cursor-grab active:cursor-grabbing">
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    draggable={false}
                    aria-label="Contactar por WhatsApp"
                    onClick={(event) => { if (drag.current?.moved) event.preventDefault(); }}
                    className="flex flex-col items-center rounded-2xl focus:outline-none focus:ring-4 focus:ring-emerald-200"
                >
                    {helpVisible && (
                        <svg viewBox="0 0 140 24" className="h-6 w-[140px] overflow-visible" aria-hidden="true">
                            <defs><path id="whatsapp-help-arc" d="M 8 31 Q 70 6 132 31" /></defs>
                            <text fill="#065f46" fontSize="13" fontWeight="700" letterSpacing="0.2">
                                <textPath href="#whatsapp-help-arc" startOffset="50%" textAnchor="middle">¿Necesitas ayuda?</textPath>
                            </text>
                        </svg>
                    )}
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(15,23,42,0.28)] transition-transform hover:scale-105 sm:h-16 sm:w-16">
            <svg
                className="h-8 w-8 sm:h-9 sm:w-9"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
            >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            </span>
                </a>
                <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setClosed(true)}
                    className="absolute bottom-1 left-1/2 grid h-6 w-6 translate-x-4 place-items-center bg-transparent p-0 text-black transition-colors hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-black/50"
                    aria-label="Cerrar ayuda de WhatsApp"
                >
                    <X className="h-3.5 w-3.5" strokeWidth={2.25} />
                </button>
            </div>
        </div>
    );
}
