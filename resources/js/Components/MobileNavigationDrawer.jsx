import AppNavigation from '@/Components/AppNavigation';
import { Link } from '@inertiajs/react';
import { Home, LogIn, LogOut, UserRound, UserRoundPlus, X } from 'lucide-react';
import { useEffect } from 'react';

const itemClassName = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-base font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-brand focus:outline-none focus:ring-2 focus:ring-red-200';

export default function MobileNavigationDrawer({ isOpen, onClose, user, showHome = false, onLinkChild }) {
    useEffect(() => {
        if (!isOpen) return undefined;

        const previousOverflow = document.body.style.overflow;
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') onClose();
        };

        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', closeOnEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', closeOnEscape);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
            <button
                type="button"
                className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
                onClick={onClose}
                aria-label="Cerrar menú"
            />

            <aside className="absolute inset-y-0 right-0 flex w-[min(86vw,22rem)] flex-col bg-white shadow-2xl">
                <div className="flex items-center justify-between bg-[#d52e27] px-5 py-4 text-white">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-red-100">Viajes Roxana</p>
                        <h2 className="mt-0.5 text-xl font-bold">Menú</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-white/70"
                        aria-label="Cerrar menú"
                    >
                        <X className="h-6 w-6" strokeWidth={2.25} />
                    </button>
                </div>

                {user && (
                    <div className="border-b border-slate-100 bg-rose-50/70 px-5 py-4">
                        <p className="truncate text-base font-bold text-slate-900">{user.name || 'Usuario'}</p>
                        <p className="mt-0.5 truncate text-sm text-slate-600">{user.email}</p>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-3 py-4">
                    {user ? (
                        <div className="space-y-1">
                            {user.is_admin && <AppNavigation variant="mobile" onNavigate={onClose} />}

                            {showHome && (
                                <Link href="/" onClick={onClose} className={itemClassName}>
                                    <Home className="h-5 w-5 text-brand" />
                                    Inicio
                                </Link>
                            )}

                            {onLinkChild && !user.is_admin && Number(user.rol) === 1 && <button type="button" onClick={() => { onClose(); onLinkChild(); }} className={itemClassName}>
                                <UserRoundPlus className="h-5 w-5 text-brand" aria-hidden="true" />
                                Vincular otro hijo
                            </button>}

                            <Link href={route('profile.edit')} onClick={onClose} className={itemClassName}>
                                <UserRound className="h-5 w-5 text-brand" />
                                Perfil
                            </Link>
                            <Link method="post" href={route('logout')} as="button" onClick={onClose} className={itemClassName}>
                                <LogOut className="h-5 w-5 text-brand" />
                                Cerrar sesión
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <Link href={route('login')} onClick={onClose} className={itemClassName}>
                                <LogIn className="h-5 w-5 text-brand" />
                                Iniciar sesión
                            </Link>
                            <Link href={route('register')} onClick={onClose} className={itemClassName}>
                                <UserRoundPlus className="h-5 w-5 text-brand" />
                                Crear una cuenta
                            </Link>
                        </div>
                    )}
                </div>
            </aside>
        </div>
    );
}
