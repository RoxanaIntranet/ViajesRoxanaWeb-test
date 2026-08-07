function PromoPanel({ className = '' }) {
    return (
        <div
            className={`relative hidden min-h-screen bg-cover bg-center lg:flex lg:w-[60%] ${className}`}
            style={{ backgroundImage: "url('/imgs/login-hero.jpg')" }}
        />
    );
}

function AuthShell({ children, maxWidth = 'sm' }) {
    const widths = {
        sm: 'max-w-[420px]',
        md: 'max-w-[640px]',
    };

    return (
        <main className="order-1 flex min-h-screen w-full flex-col items-center justify-center bg-surface-cream px-4 py-10 lg:w-[40%]">
            <div className={`w-full ${widths[maxWidth]}`}>{children}</div>
        </main>
    );
}

export default function AuthLayout({ children, promoPosition = 'left', maxWidth = 'sm' }) {
    const promo = <PromoPanel className={promoPosition === 'right' ? 'order-2' : ''} />;

    return (
        <div className="flex min-h-screen flex-col lg:flex-row">
            {promoPosition === 'left' ? (
                <>
                    {promo}
                    <AuthShell maxWidth={maxWidth}>{children}</AuthShell>
                </>
            ) : (
                <>
                    <AuthShell maxWidth={maxWidth}>{children}</AuthShell>
                    {promo}
                </>
            )}
        </div>
    );
}
