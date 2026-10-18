import AppNavigation from '@/Components/AppNavigation';
import NotificationDropdown from '@/Components/NotificationDropdown';
import Dropdown from '@/Components/Dropdown';
import MobileNavigationDrawer from '@/Components/MobileNavigationDrawer';
import { Link, usePage } from '@inertiajs/react';
import { useState } from 'react';

export default function AuthenticatedLayout({ header, children }) {
    const user = usePage().props.auth.user;

    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);

    return (
        <div className={`min-h-screen ${user.is_admin ? 'bg-[#fff9f7]' : 'bg-gradient-to-br from-rose-50 via-orange-50 to-amber-50'}`}>
            <nav className="sticky top-0 z-50 border-b border-white/15 bg-gradient-to-r from-[#8f252a] via-[#b9272d] to-[#d52e27] shadow-[0_8px_24px_rgba(103,25,29,0.16)] backdrop-blur">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        <div className="flex">
                            <div className="flex shrink-0 items-center">
                                <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity duration-200">
                                    <img
                                        src="/imgs/logo-roxana-blanco.png"
                                        alt="Viajes Roxana"
                                        className="h-12 w-auto"
                                    />
                                </Link>
                            </div>

                            {user.is_admin && <AppNavigation />}
                        </div>

                        <div className="hidden md:ms-6 md:flex md:items-center md:gap-3">
                            {user.is_admin && <NotificationDropdown />}

                            <div className="relative">
                                <Dropdown>
                                    <Dropdown.Trigger>
                                        <span className="inline-flex rounded-md">
                                            <button
                                                type="button"
                                                className="inline-flex items-center px-4 py-2 border border-red-200 text-sm leading-4 font-medium rounded-xl text-red-600 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-200 shadow-sm"
                                            >
                                                <div className="w-6 h-6 bg-red-100 rounded-full flex items-center justify-center mr-2">
                                                    <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                    </svg>
                                                </div>
                                                {user.name}

                                                <svg
                                                    className="-me-0.5 ms-2 h-4 w-4"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    viewBox="0 0 20 20"
                                                    fill="currentColor"
                                                >
                                                    <path
                                                        fillRule="evenodd"
                                                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                        clipRule="evenodd"
                                                    />
                                                </svg>
                                            </button>
                                        </span>
                                    </Dropdown.Trigger>

                                    <Dropdown.Content>
                                        <Dropdown.Link href={route('profile.edit')}>
                                            Perfil
                                        </Dropdown.Link>
                                        <Dropdown.Link
                                            href={route('logout')}
                                            method="post"
                                            as="button"
                                        >
                                            Cerrar sesión
                                        </Dropdown.Link>
                                    </Dropdown.Content>
                                </Dropdown>
                            </div>
                        </div>

                        <div className="-me-2 flex items-center gap-2 md:hidden">
                            {user.is_admin && <NotificationDropdown />}

                            <button
                                onClick={() => setShowingNavigationDropdown((previousState) => !previousState)}
                                className="inline-flex items-center justify-center rounded-md p-2 text-white hover:bg-red-500 hover:text-white focus:bg-red-500 focus:text-white focus:outline-none transition duration-150 ease-in-out"
                                aria-label="Abrir menú"
                                aria-expanded={showingNavigationDropdown}
                            >
                                <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            <MobileNavigationDrawer
                isOpen={showingNavigationDropdown}
                onClose={() => setShowingNavigationDropdown(false)}
                user={user}
                showHome
            />

            {header && (
                <header className="border-b border-red-100 bg-white/90 backdrop-blur">
                    <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8">
                        {header}
                    </div>
                </header>
            )}

            <main className={user.is_admin ? 'admin-workspace' : ''}>{children}</main>
        </div>
    );
}
