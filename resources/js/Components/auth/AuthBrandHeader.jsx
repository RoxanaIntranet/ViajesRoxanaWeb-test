export default function AuthBrandHeader({
    slogan = "Tu viaje, nuestra pasión",
    className = "",
}) {
    return (
        <div className={`text-center ${className}`}>
            <img
                src="/imgs/logo-viajesroxana-min.png"
                alt=""
                className="mx-auto h-16 w-auto"
            />
            <p class="mt-2 text-2xl font-extrabold uppercase">
                <span class="text-black">Viajes</span>
                <span class="text-brand"> Roxana</span>
            </p>
            {slogan && <p className="mt-1 text-base text-gray-500">{slogan}</p>}
        </div>
    );
}
