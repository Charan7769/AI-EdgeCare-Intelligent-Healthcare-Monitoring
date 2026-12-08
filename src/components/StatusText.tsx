import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Radio } from 'lucide-react';

interface StatusTextProps {
  status: string;
  compact?: boolean;
}

const STATUS_STYLE_MAP: Record<
  string,
  { color: string; label: string; icon: 'ok' | 'warn' | 'danger' | 'critical' | 'wait' }
> = {
  // ARDS
  WARMING_UP: { color: 'text-amber-700', label: 'WARMING_UP', icon: 'wait' },
  POOR_SIGNAL: { color: 'text-slate-600', label: 'POOR_SIGNAL', icon: 'wait' },
  SPO2_CEILING: { color: 'text-blue-700', label: 'SpO2 > 97% (Ceiling)', icon: 'ok' },
  NORMAL: { color: 'text-teal-700', label: 'NORMAL', icon: 'ok' },
  MILD_RANGE: { color: 'text-amber-700', label: 'MILD_RANGE', icon: 'warn' },
  MODERATE_RANGE: { color: 'text-orange-700', label: 'MODERATE_RANGE', icon: 'danger' },
  SEVERE_RANGE: { color: 'text-red-700', label: 'SEVERE_RANGE', icon: 'critical' },
  // BP
  STABLE: { color: 'text-teal-700', label: 'STABLE', icon: 'ok' },
  RISK_NEXT_5_MIN: { color: 'text-orange-700', label: 'RISK_NEXT_5_MIN', icon: 'danger' },
  HYPOTENSION_NOW: { color: 'text-red-700', label: 'HYPOTENSION_NOW', icon: 'critical' },
  // Heat Index
  CAUTION: { color: 'text-amber-700', label: 'CAUTION', icon: 'warn' },
  EXTREME_CAUTION: { color: 'text-orange-700', label: 'EXTREME_CAUTION', icon: 'danger' },
  DANGER: { color: 'text-red-700', label: 'DANGER', icon: 'critical' },
  EXTREME_DANGER: { color: 'text-rose-800', label: 'EXTREME_DANGER', icon: 'critical' },
  // Security / Signal
  GOOD: { color: 'text-teal-700', label: 'GOOD SIGNAL', icon: 'ok' },
  VERIFIED: { color: 'text-teal-700', label: 'VERIFIED', icon: 'ok' },
  UNVERIFIED: { color: 'text-slate-500', label: 'UNVERIFIED', icon: 'wait' },
  TAMPER_DETECTED: { color: 'text-red-700', label: 'TAMPER_DETECTED', icon: 'critical' },
};

export function StatusText({ status, compact = false }: StatusTextProps) {
  const cfg = STATUS_STYLE_MAP[status] ?? {
    color: 'text-slate-700',
    label: status,
    icon: 'wait' as const,
  };

  const Icon =
    cfg.icon === 'ok'
      ? CheckCircle2
      : cfg.icon === 'warn'
        ? AlertTriangle
        : cfg.icon === 'danger' || cfg.icon === 'critical'
          ? AlertOctagon
          : status === 'POOR_SIGNAL'
            ? Radio
            : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-semibold whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${cfg.color}`}
    >
      <Icon className={compact ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
