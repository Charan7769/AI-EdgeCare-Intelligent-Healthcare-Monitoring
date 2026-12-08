import { useState } from 'react';
import {
  SIMULATION_INTERVAL_LIMITS,
  clampSimulationIntervalMs,
} from '../shared/validation.ts';

interface IntervalControlProps {
  idPrefix: string;
  intervalMs: number;
  onChange: (ms: number) => void;
}

export function IntervalControl({ idPrefix, intervalMs, onChange }: IntervalControlProps) {
  const [draft, setDraft] = useState(String(intervalMs));
  const [rangeError, setRangeError] = useState<string | null>(null);

  const handlePreset = (ms: number) => {
    setRangeError(null);
    setDraft(String(ms));
    onChange(ms);
  };

  const applyCustom = (raw: string) => {
    setDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      setRangeError('Interval is required (300–5000 ms).');
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      setRangeError('Enter a numeric interval in milliseconds.');
      return;
    }
    if (num < SIMULATION_INTERVAL_LIMITS.minMs || num > SIMULATION_INTERVAL_LIMITS.maxMs) {
      setRangeError(
        `Must be between ${SIMULATION_INTERVAL_LIMITS.minMs} and ${SIMULATION_INTERVAL_LIMITS.maxMs} ms.`,
      );
      return;
    }
    setRangeError(null);
    onChange(clampSimulationIntervalMs(num, intervalMs));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={`${idPrefix}-interval`} className="text-xs font-medium text-slate-700">
          Sampling Interval
        </label>
        <span className="font-mono tabular-nums text-xs text-slate-500">
          {(intervalMs / 1000).toFixed(2)}s ({intervalMs} ms)
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {SIMULATION_INTERVAL_LIMITS.presets.map((preset) => {
          const active = intervalMs === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => handlePreset(preset.value)}
              className={`px-2 py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 border-blue-600 text-blue-800 font-semibold'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {(preset.value / 1000).toFixed(1)}s
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <input
          id={`${idPrefix}-interval`}
          type="number"
          step={100}
          min={SIMULATION_INTERVAL_LIMITS.minMs}
          max={SIMULATION_INTERVAL_LIMITS.maxMs}
          value={draft}
          onChange={(e) => applyCustom(e.target.value)}
          onBlur={() => {
            if (rangeError) {
              setDraft(String(intervalMs));
              setRangeError(null);
            }
          }}
          aria-label="Custom simulation interval in milliseconds"
          className="w-28 px-2.5 py-1.5 font-mono tabular-nums text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        <span className="text-xs text-slate-500">ms custom (300–5000)</span>
      </div>

      {rangeError && <p className="text-xs text-red-700">{rangeError}</p>}
    </div>
  );
}
