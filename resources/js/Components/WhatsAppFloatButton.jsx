import { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { X } from 'lucide-react';

/** Soporte flotante global disponible en todas las pantallas. */
export default function WhatsAppFloatButton() {
    const { props, url } = usePage();
    const user = props.auth?.user;
    const phone = String(props.whatsapp_contact_phone || '').replace(/\D/g, '');
    const [closed, setClosed] = useState(false);

    const [position, setPosition] = useState(null);
    const drag = useRef(null);

    useEffect(() => {
        setClosed(false);

    }, [url]);


    // El acceso de soporte está dirigido a padres y visitantes. Los equipos TC
    // y Administración ya trabajan dentro de la plataforma y no lo necesitan.
    const isTcOrAdmin = Boolean(user?.is_admin)
        || Number(user?.rol) === 2
        || Number(user?.rol) === 3;

    if (!phone || closed || isTcOrAdmin) {
        return null;
    }

    const message = encodeURIComponent('Hola, necesito ayuda con la intranet de Viajes Roxana.');
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const href = isMobile
        ? `https://wa.me/${phone}?text=${message}`
        : `https://web.whatsapp.com/send?phone=${phone}&text=${message}`;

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

        if (moved) {
            if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) {
                event.currentTarget.setPointerCapture?.(event.pointerId);
            }
            setPosition({ left, top });
        }
    };

    const endDrag = (event) => {
        if (!drag.current) return;
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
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
            <div className="relative flex w-20 flex-col items-center pb-3 sm:w-24 cursor-grab active:cursor-grabbing">
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    draggable={false}
                    aria-label="Contactar por WhatsApp"
                    onClick={(event) => { if (drag.current?.moved) event.preventDefault(); }}
                    className="flex flex-col items-center rounded-2xl focus:outline-none focus:ring-4 focus:ring-emerald-200"
                >
                    <img
                        src="/img/whatsapp-support.png"
                        alt="Asesora de WhatsApp"
                        draggable={false}
                        className="h-20 w-20 object-contain drop-shadow-lg transition-transform hover:scale-105 sm:h-24 sm:w-24"
                    />
                </a>
                <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => setClosed(true)}
                    className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center bg-transparent p-0 text-black transition-colors hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-black/50"
                    aria-label="Cerrar ayuda de WhatsApp"
                >
                    <X className="h-3.5 w-3.5" strokeWidth={2.25} />
                </button>
            </div>
        </div>
    );
}
