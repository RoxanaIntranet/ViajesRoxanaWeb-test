const defaultLabels = ['Tus datos', 'Validación'];

export default function StepIndicator({
    currentStep,
    totalSteps = 2,
    labels = defaultLabels,
}) {
    return (
        <div
            className="mb-8 flex items-start justify-center"
            aria-label={`Paso ${currentStep} de ${totalSteps}`}
        >
            {Array.from({ length: totalSteps }, (_, index) => {
                const step = index + 1;
                const isActive = currentStep >= step;
                const label = labels[index] ?? `Paso ${step}`;

                return (
                    <div key={step} className="flex items-start">
                        {index > 0 && (
                            <div
                                className={`mt-[18px] h-0.5 w-16 sm:w-24 shrink-0 ${
                                    isActive ? 'bg-brand' : 'bg-gray-200'
                                }`}
                                aria-hidden
                            />
                        )}
                        <div className="flex flex-col items-center gap-2 min-w-[4.5rem]">
                            <div
                                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                                    isActive
                                        ? 'bg-brand text-white'
                                        : 'border-2 border-gray-200 bg-white text-gray-400'
                                }`}
                            >
                                {step}
                            </div>
                            <span
                                className={`text-xs font-semibold text-center leading-tight ${
                                    isActive ? 'text-brand' : 'text-gray-400'
                                }`}
                            >
                                {label}
                            </span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
