function PromoPanel({ className = '' }) {
    return (
        <div
            className={`relative hidden min-h-screen bg-cover bg-center lg:flex lg:w-[55%] ${className}`}
            style={{ backgroundImage: "url('/imgs/login-hero.jpg')" }}
        >
            {/* Oscurece la foto para que el texto destaque */}
            <div className="absolute inset-0 bg-black/45" aria-hidden="true" />

            <div className="relative z-10 flex flex-1 flex-col justify-end p-10 lg:p-14">
                <p className="text-5xl font-black leading-none tracking-tight text-white lg:text-6xl">
                    Su viaje
                </p>
                <p className="text-5xl font-black leading-none tracking-tight text-white lg:text-6xl">
                    siempre conectado
                </p>
            </div>
        </div>
    );
}

function AuthShell({ children, maxWidth = 'sm', backgroundClassName = 'bg-surface-cream' }) {
    const widths = {
        sm: 'max-w-[420px]',
        md: 'max-w-[640px]',
    };

    return (
        <main className={`order-1 flex min-h-screen w-full flex-col items-center justify-center px-4 py-7 sm:px-6 lg:w-[45%] lg:px-4 ${backgroundClassName}`}>
            <div className={`w-full ${widths[maxWidth]}`}>{children}</div>
        </main>
    );
}

export default function AuthLayout({
    children,
    promoPosition = 'left',
    maxWidth = 'sm',
    backgroundClassName = 'bg-surface-cream',
}) {
    const promo = <PromoPanel className={promoPosition === 'right' ? 'order-2' : ''} />;

    return (
        <div className="flex min-h-screen flex-col lg:flex-row">
            {promoPosition === 'left' ? (
                <>
                    {promo}
                    <AuthShell maxWidth={maxWidth} backgroundClassName={backgroundClassName}>{children}</AuthShell>
                </>
            ) : (
                <>
                    <AuthShell maxWidth={maxWidth} backgroundClassName={backgroundClassName}>{children}</AuthShell>
                    {promo}
                </>
            )}
        </div>
    );
}
