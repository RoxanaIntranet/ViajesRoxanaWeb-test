export default function StepIndicator({ currentStep, totalSteps = 2 }) {
    return (
        <div
            className="mb-8 flex items-center justify-center gap-0"
            aria-label={`Paso ${currentStep} de ${totalSteps}`}
        >
            {Array.from({ length: totalSteps }, (_, index) => {
                const step = index + 1;
                const isActive = currentStep >= step;

                return (
                    <div key={step} className="flex items-center">
                        {index > 0 && (
                            <div
                                className={`h-0.5 w-16 sm:w-24 ${isActive ? 'bg-brand' : 'bg-gray-200'}`}
                                aria-hidden
                            />
                        )}
                        <div
                            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                                isActive ? 'bg-brand text-white' : 'bg-gray-200 text-gray-500'
                            }`}
                        >
                            {step}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
