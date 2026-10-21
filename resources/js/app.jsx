import '../css/app.css';
import '../css/parent-view.css';
import { useEffect } from 'react';
import './bootstrap';

import WhatsAppFloatButton from '@/Components/WhatsAppFloatButton';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Viajes Roxana';

// Si el navegador restaura la página desde bfcache (botón atrás), recarga para
// sincronizar sesión/CSRF y evitar 419 en formularios auth.
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        window.location.reload();
    }
});

// Scope the family design to parent accounts, including dialogs rendered in portals.
function ParentViewTheme({ children }) {
    useEffect(() => {
        document.body.classList.add('parent-view');
        return () => document.body.classList.remove('parent-view');
    }, []);
    return children;
}

createInertiaApp({
    title: (title) => title || appName,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.jsx`,
            import.meta.glob('./Pages/**/*.jsx'),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        // Render prop de Inertia: el botón queda fuera de cada layout y se
        // mantiene en login, fichas públicas y páginas autenticadas.
        root.render(
            <App {...props}>
                {({ Component, key, props: pageProps }) => {
                    const page = <Component key={key} {...pageProps} />;
                    const content =
                        typeof Component.layout === 'function'
                            ? Component.layout(page)
                            : page;

                    return (
                        <>
                            {Number(pageProps.auth?.user?.rol) === 1 && !pageProps.auth?.user?.is_admin
                                ? <ParentViewTheme>{content}</ParentViewTheme>
                                : content}
                            <WhatsAppFloatButton />
                        </>
                    );
                }}
            </App>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});
