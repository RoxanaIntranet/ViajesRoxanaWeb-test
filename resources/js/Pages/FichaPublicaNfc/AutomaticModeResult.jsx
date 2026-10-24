import { AlertCircle, CheckCircle2, Clock3 } from 'lucide-react';

const RESULT_STYLES = {
  queued: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    title: 'Mensaje automático en cola',
    icon: CheckCircle2,
  },
  failed: {
    container: 'border-red-200 bg-red-50 text-red-900',
    title: 'Error en el mensaje automático',
    icon: AlertCircle,
  },
  skipped: {
    container: 'border-red-200 bg-red-50 text-red-900',
    title: 'Mensaje automático no enviado',
    icon: AlertCircle,
  },
};

const DEFAULT_STYLE = {
  container: 'border-amber-200 bg-amber-50 text-amber-900',
  title: 'Escaneo ya registrado',
  icon: Clock3,
};

export default function AutomaticModeResult({ result }) {
  if (!result) return null;

  const style = RESULT_STYLES[result.status] || DEFAULT_STYLE;
  const Icon = style.icon;

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 shadow-sm ${style.container}`}
      role={result.status === 'failed' || result.status === 'skipped' ? 'alert' : 'status'}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="text-sm font-bold">
          {style.title} · Modo {result.mode?.name || 'NFC'}
        </p>
        <p className="mt-1 text-sm leading-5">{result.message}</p>
      </div>
    </div>
  );
}
