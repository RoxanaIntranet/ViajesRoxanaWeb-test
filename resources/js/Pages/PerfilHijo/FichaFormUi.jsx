import { Children, cloneElement, isValidElement, useId } from 'react';
import { CircleHelp, LockKeyhole, LoaderCircle, Save, ShieldCheck } from 'lucide-react';
import './fichaForms.css';

export function SectionCard({ icon: Icon, title, description, optional, children }) {
    const id = useId();
    return (
        <section className="vf-card" aria-labelledby={id}>
            <header className="vf-section-heading">
                <span className="vf-section-icon"><Icon size={23} aria-hidden="true" /></span>
                <div>{optional && <span className="vf-section-optional">Opcional</span>}<h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>
            </header>
            <div className="vf-fields">{children}</div>
        </section>
    );
}

export function Field({ label, htmlFor, optional, hint, error, children }) {
    const description = [error && `${htmlFor}-error`, hint && `${htmlFor}-hint`].filter(Boolean).join(' ') || undefined;
    return (
        <div className="vf-field">
            <label htmlFor={htmlFor}>{label}{optional && <span> (opcional)</span>}</label>
            {Children.map(children, (child) => isValidElement(child) ? cloneElement(child, {
                'aria-invalid': Boolean(error), 'aria-describedby': description,
            }) : child)}
            {hint && <p id={`${htmlFor}-hint`} className="vf-hint">{hint}</p>}
            {error && <p id={`${htmlFor}-error`} className="vf-error" role="alert">{error}</p>}
        </div>
    );
}

export function FormInput({ className = '', ...props }) {
    return <input {...props} className={`vf-input ${className}`} />;
}

export function FormSelect({ className = '', children, ...props }) {
    return <select {...props} className={`vf-input ${className}`}>{children}</select>;
}

export function FormTextarea({ className = '', ...props }) {
    return <textarea {...props} className={`vf-input vf-textarea ${className}`} />;
}

export function FormCheckbox({ id, children, ...props }) {
    return <label className="vf-checkbox" htmlFor={id}><input {...props} id={id} type="checkbox" /><span>{children}</span></label>;
}

export function YesNoToggle({ name, question, hint, value, onChange }) {
    return (
        <fieldset id={name} className="vf-question" tabIndex={-1} aria-describedby={hint ? `${name}-hint` : undefined}>
            <legend>{question}</legend>
            {hint && <p className="vf-hint" id={`${name}-hint`}>{hint}</p>}
            <div className="vf-options">
                {['Sí', 'No'].map((option) => (
                    <label key={option} className={`vf-option ${value === option ? 'is-selected' : ''}`}>
                        <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
                        {option}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function FormFooter({ processing, submitLabel, saved, dirty }) {
    return (
        <div className="vf-save">
            <p role="status">
                {dirty
                    ? 'Tienes cambios sin guardar.'
                    : saved
                      ? 'Los cambios se guardaron correctamente.'
                      : 'Revise la información antes de guardar.'}
            </p>
            <button type="submit" disabled={processing}>
                {processing ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true" /> : <Save size={20} aria-hidden="true" />}
                {processing ? 'Guardando…' : submitLabel}
            </button>
        </div>
    );
}

export function SecurityFaq({ className = 'vf-help' }) {
    return (
        <section className={className} aria-labelledby="ficha-seguridad">
            <div className="vf-help-title">
                <span className="vf-security-icon"><LockKeyhole size={21} aria-hidden="true" /></span>
                <div>
                    <p className="vf-eyebrow">PRIVACIDAD</p>
                    <h2 id="ficha-seguridad">Su información está protegida</h2>
                </div>
            </div>
            <p>Solo el personal autorizado puede consultar estos datos durante el viaje.</p>
            <div className="vf-help-divider" />
            <div className="vf-faq-title"><CircleHelp size={18} aria-hidden="true" /><h3>Preguntas frecuentes</h3></div>
            <details className="vf-faq"><summary>¿Puedo actualizarla después?</summary><p>Sí. Vuelve a esta ficha cuando necesites corregir o completar información.</p></details>
            <details className="vf-faq"><summary>¿Para qué se utilizan estos datos?</summary><p>Para cuidar al estudiante y actuar con rapidez ante una necesidad durante el viaje.</p></details>
            <div className="vf-security-note"><ShieldCheck size={17} aria-hidden="true" /><span>Uso exclusivo para seguridad y asistencia.</span></div>
        </section>
    );
}

export function FichaLayout({ children, onSubmit, processing }) {
    return (
        <form onSubmit={onSubmit} className="vf-page" aria-busy={processing}>
            <div className="vf-layout">
                <div className="vf-main">
                    {children}
                </div>
            </div>
        </form>
    );
}
