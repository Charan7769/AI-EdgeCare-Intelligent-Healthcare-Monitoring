import React, { useState } from 'react';
import { Play, RotateCcw, Send, Square } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IntervalControl } from '../components/IntervalControl.tsx';
import { StatusText } from '../components/StatusText.tsx';
import { type HeatScenario, useEdgeCare } from '../context/EdgeCareContext.tsx';
import type { HeatPersonId, HeatReadingRecord, HeatRiskLevel } from '../shared/types.ts';
import { validateHeatInput } from '../shared/validation.ts';

function riskColorHex(level: HeatRiskLevel): string {
  switch (level) {
    case 'EXTREME_DANGER':
      return '#9F1239';
    case 'DANGER':
      return '#DC2626';
    case 'EXTREME_CAUTION':
      return '#EA580C';
    case 'CAUTION':
      return '#D97706';
    default:
      return '#0D9488';
  }
}

function HeatIndexGauge({
  heatIndexF,
  heatIndexC,
  riskLevel,
}: {
  heatIndexF: number | null;
  heatIndexC: number | null;
  riskLevel: HeatRiskLevel | null;
}) {
  const minVal = 70;
  const maxVal = 140;
  const clamped = heatIndexF !== null ? Math.max(minVal, Math.min(maxVal, heatIndexF)) : minVal;
  const pct = (clamped - minVal) / (maxVal - minVal);
  const radius = 56;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct);
  const strokeColor = riskLevel ? riskColorHex(riskLevel) : '#CBD5E1';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 140 82" className="w-40 h-24" role="img" aria-label="Heat Index gauge">
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
        <text
          x="70"
          y="54"
          textAnchor="middle"
          className="fill-slate-900 font-mono font-semibold"
          style={{ fontSize: '18px' }}
        >
          {heatIndexF !== null ? `${heatIndexF.toFixed(1)}°F` : '—'}
        </text>
        <text
          x="70"
          y="71"
          textAnchor="middle"
          className="fill-slate-500 font-mono"
          style={{ fontSize: '11px' }}
        >
          {heatIndexC !== null ? `${heatIndexC.toFixed(1)}°C` : 'No reading'}
        </text>
      </svg>
      <div className="w-40 flex justify-between font-mono text-[10px] text-slate-400 px-1">
        <span>70°F</span>
        <span>103°F</span>
        <span>140°F</span>
      </div>
    </div>
  );
}

function PersonComparisonCard({
  title,
  subtitle,
  record,
}: {
  title: string;
  subtitle: string;
  record: HeatReadingRecord | null;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">
            {record ? `Pseudonym: ${record.pseudonymId} · ${subtitle}` : subtitle}
          </p>
        </div>
        {record ? (
          <StatusText status={record.personalRisk} compact />
        ) : (
          <span className="font-mono text-xs text-slate-400">Idle</span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <HeatIndexGauge
          heatIndexF={record?.heatIndexF ?? null}
          heatIndexC={record?.heatIndexC ?? null}
          riskLevel={record?.personalRisk ?? null}
        />

        <dl className="flex-1 w-full grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <div>
            <dt className="text-slate-500">Height / Weight</dt>
            <dd className="font-mono tabular-nums font-semibold text-slate-900">
              {record ? `${record.heightCm} cm · ${record.weightKg} kg` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Weight Loss (Base)</dt>
            <dd
              className={`font-mono tabular-nums font-semibold ${
                record && record.weightLossPct >= 2 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {record ? `${record.weightLossPct.toFixed(2)}% (${record.baselineWeightKg} kg)` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Body Water</dt>
            <dd
              className={`font-mono tabular-nums font-semibold ${
                record && record.bodyWaterPct < 50 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {record ? `${record.bodyWaterPct.toFixed(1)}%` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Calculated BMI</dt>
            <dd
              className={`font-mono tabular-nums font-semibold ${
                record && record.bmi >= 30 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {record ? `${record.bmi.toFixed(1)} kg/m²` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Room Temp</dt>
            <dd className="font-mono tabular-nums text-slate-900">
              {record ? `${record.tempC}°C (${record.tempF}°F)` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Rel. Humidity</dt>
            <dd className="font-mono tabular-nums text-slate-900">
              {record ? `${record.humidityPct}%` : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="pt-3 border-t border-slate-100 text-xs">
        {record ? (
          record.escalated ? (
            <div className="text-orange-800 bg-orange-50 border border-orange-200 rounded-md px-3 py-2">
              <span className="font-semibold">
                Personal Risk Raised (+1 Level: {record.baseRisk} → {record.personalRisk}):
              </span>{' '}
              {record.escalationReasons.join(' · ')}
            </div>
          ) : (
            <div className="text-slate-600">
              Base NWS category ({record.baseRisk}) maintained — no personal vulnerability escalation triggered.
            </div>
          )
        ) : (
          <div className="text-slate-400">
            Submit a manual reading or start simulation to compare personal risk adjustment.
          </div>
        )}
      </div>
    </div>
  );
}

export function HeatIndexCaseStudyView() {
  const {
    snapshot,
    heatRunning,
    setHeatRunning,
    heatScenario,
    setHeatScenario,
    heatIntervalMs,
    setHeatIntervalMs,
    sendHeat,
    resetScope,
  } = useEdgeCare();

  const [mode, setMode] = useState<'simulation' | 'manual'>('simulation');
  const [personId, setPersonId] = useState<HeatPersonId>('PERSON_A');
  const [heightCm, setHeightCm] = useState('175');
  const [weightKg, setWeightKg] = useState('69.2');
  const [baselineWeightKg, setBaselineWeightKg] = useState('70.0');
  const [bodyWaterPct, setBodyWaterPct] = useState('56.5');
  const [tempC, setTempC] = useState('32.0');
  const [humidityPct, setHumidityPct] = useState('68');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const personA = snapshot?.heat.latestByPerson.PERSON_A ?? null;
  const personB = snapshot?.heat.latestByPerson.PERSON_B ?? null;
  const curveAt32C = snapshot?.heat.curveAt32C ?? [];
  const readings = snapshot?.heat.readings ?? [];

  const hNum = Number(heightCm);
  const wNum = Number(weightKg);
  const previewBmi =
    Number.isFinite(hNum) && hNum > 0 && Number.isFinite(wNum) && wNum > 0
      ? (wNum / ((hNum / 100) * (hNum / 100))).toFixed(1)
      : '—';

  const trendData = readings.slice(-30).map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], {
      minute: '2-digit',
      second: '2-digit',
    }),
    heatIndexF: r.heatIndexF,
    personAHi: r.personId === 'PERSON_A' ? r.heatIndexF : null,
    personBHi: r.personId === 'PERSON_B' ? r.heatIndexF : null,
    weightLossPct: r.weightLossPct,
  }));

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const validation = validateHeatInput({
      personId,
      heightCm,
      weightKg,
      baselineWeightKg,
      bodyWaterPct,
      tempC,
      humidityPct,
      source: 'manual',
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setSubmitting(true);
    try {
      await sendHeat(validation.value);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Case Study III · Body Composition Scale · BMI = Weight / Height² · US NWS Heat Index
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Body Composition &amp; Personalized Heat Index
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('simulation')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'simulation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Simulation Mode
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'manual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual Input Mode
            </button>
          </div>

          <button
            type="button"
            onClick={() => void resetScope('HEAT')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Case III
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison: Person A vs Person B */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <PersonComparisonCard
          title="Person A (Baseline Profile)"
          subtitle="Healthy Hydration & BMI"
          record={personA}
        />
        <PersonComparisonCard
          title="Person B (Vulnerable Profile)"
          subtitle="Elevated BMI / Fluid Loss Tracking"
          record={personB}
        />
      </div>

      {/* Controls + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          {mode === 'simulation' ? (
            <>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Dual-Subject Scale &amp; Environment Simulator
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Alternates live height, weight, BMI, body water, and shared room microclimate for
                  Person A and Person B every {(heatIntervalMs / 1000).toFixed(2)}s.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="heat-scenario" className="block text-xs font-medium text-slate-700">
                  Ambient Room Environment Preset
                </label>
                <select
                  id="heat-scenario"
                  value={heatScenario}
                  onChange={(e) => setHeatScenario(e.target.value as HeatScenario)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="temperate">Temperate (~26°C, 48% RH)</option>
                  <option value="warm_humid">Warm &amp; Humid (~32°C, 55–78% RH)</option>
                  <option value="heatwave">Severe Heatwave (~37°C, 65–82% RH)</option>
                </select>
              </div>

              <IntervalControl
                idPrefix="heat"
                intervalMs={heatIntervalMs}
                onChange={setHeatIntervalMs}
              />

              <button
                type="button"
                onClick={() => setHeatRunning(!heatRunning)}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  heatRunning
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-blue-700 text-white hover:bg-blue-800'
                }`}
              >
                {heatRunning ? (
                  <>
                    <Square className="h-4 w-4" aria-hidden="true" />
                    Stop Heat Index Simulation
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Start Heat Index Simulation
                  </>
                )}
              </button>
            </>
          ) : (
            <form onSubmit={handleManualSubmit} noValidate className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Manual Scale &amp; Room Input
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter height and weight to auto-calculate BMI and evaluate personalized NWS heat risk.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPersonId('PERSON_A');
                    setHeightCm('175');
                    setBaselineWeightKg('70.0');
                    setWeightKg('69.3');
                    setBodyWaterPct('57.0');
                    setFieldErrors({});
                    setFormError(null);
                  }}
                  className={`py-2 text-xs font-medium rounded-lg border transition-colors ${
                    personId === 'PERSON_A'
                      ? 'bg-blue-50 border-blue-600 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Person A (SUBJ-ALPHA)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPersonId('PERSON_B');
                    setHeightCm('173');
                    setBaselineWeightKg('94.0');
                    setWeightKg('91.6');
                    setBodyWaterPct('47.8');
                    setFieldErrors({});
                    setFormError(null);
                  }}
                  className={`py-2 text-xs font-medium rounded-lg border transition-colors ${
                    personId === 'PERSON_B'
                      ? 'bg-blue-50 border-blue-600 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Person B (SUBJ-BETA)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="heat-height" className="block text-xs font-medium text-slate-700">
                    Height (100–230 cm)
                  </label>
                  <input
                    id="heat-height"
                    type="number"
                    step="0.5"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.heightCm)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.heightCm ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.heightCm && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.heightCm}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="heat-weight" className="block text-xs font-medium text-slate-700">
                    Current Weight (25–250 kg)
                  </label>
                  <input
                    id="heat-weight"
                    type="number"
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.weightKg)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.weightKg ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.weightKg && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.weightKg}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="heat-baseline" className="block text-xs font-medium text-slate-700">
                    Baseline Weight (25–250 kg)
                  </label>
                  <input
                    id="heat-baseline"
                    type="number"
                    step="0.1"
                    value={baselineWeightKg}
                    onChange={(e) => setBaselineWeightKg(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.baselineWeightKg)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.baselineWeightKg ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.baselineWeightKg && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.baselineWeightKg}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="heat-water" className="block text-xs font-medium text-slate-700">
                    Body Water (20–85%)
                  </label>
                  <input
                    id="heat-water"
                    type="number"
                    step="0.1"
                    value={bodyWaterPct}
                    onChange={(e) => setBodyWaterPct(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.bodyWaterPct)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.bodyWaterPct ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.bodyWaterPct && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.bodyWaterPct}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="heat-temp" className="block text-xs font-medium text-slate-700">
                    Room Temp (−10 to 60°C)
                  </label>
                  <input
                    id="heat-temp"
                    type="number"
                    step="0.1"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.tempC)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.tempC ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.tempC && <p className="mt-1 text-[11px] text-red-700">{fieldErrors.tempC}</p>}
                </div>
                <div>
                  <label htmlFor="heat-rh" className="block text-xs font-medium text-slate-700">
                    Rel. Humidity (0–100%)
                  </label>
                  <input
                    id="heat-rh"
                    type="number"
                    step="1"
                    value={humidityPct}
                    onChange={(e) => setHumidityPct(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.humidityPct)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.humidityPct ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.humidityPct && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.humidityPct}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs py-2 px-3 bg-slate-50 border border-slate-200 rounded-md">
                <span className="text-slate-600">Auto-Calculated BMI (Weight / Height²)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {previewBmi} kg/m²
                </span>
              </div>

              {formError && <p className="text-xs text-red-700">{formError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting
                  ? 'Computing Heat Index...'
                  : `Evaluate ${personId === 'PERSON_A' ? 'Person A' : 'Person B'}`}
              </button>
            </form>
          )}

          {/* Escalation & NWS Rule Summary */}
          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
            <h3 className="font-semibold text-slate-900">NWS Classification &amp; Escalation Rules</h3>
            <div className="grid grid-cols-2 gap-y-1 text-slate-600 font-mono">
              <span className="text-amber-700">CAUTION</span>
              <span className="text-right">80°F – 89.9°F</span>
              <span className="text-orange-700">EXTREME_CAUTION</span>
              <span className="text-right">90°F – 102.9°F</span>
              <span className="text-red-700">DANGER</span>
              <span className="text-right">103°F – 124.9°F</span>
              <span className="text-rose-800">EXTREME_DANGER</span>
              <span className="text-right">≥ 125°F</span>
            </div>
            <p className="pt-2 text-slate-600 leading-relaxed">
              Personal risk rises by <span className="font-semibold text-slate-900">+1 level</span> if
              weight loss ≥ 2%, body water &lt; 50%, or BMI ≥ 30.
            </p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Formula note: Uses US NWS Steadman formula below 80°F and Rothfusz 9-term polynomial
              regression with low/high RH adjustments above 80°F. Assumes shaded, light-wind indoor
              conditions; educational wellness model only.
            </p>
          </div>
        </div>

        {/* Charts Column: 32°C NWS Curve + Live Session Heat Index Trend */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Heat Index vs. Relative Humidity at 32°C (89.6°F)
              </h2>
              <p className="text-xs text-slate-500">
                Computed dynamically using US NWS Rothfusz regression with live Person A &amp; Person B markers
              </p>
            </div>

            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curveAt32C} margin={{ top: 14, right: 24, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="humidity"
                    type="number"
                    domain={[10, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <YAxis
                    domain={[80, 145]}
                    tickFormatter={(v) => `${v}°F`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${value}${String(name).includes('°C') ? '°C' : '°F'}`,
                      String(name),
                    ]}
                    labelFormatter={(rh) => `Relative Humidity: ${rh}% (at 32°C)`}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine
                    y={90}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Extreme Caution 90°F',
                      position: 'insideBottomRight',
                      fill: '#B45309',
                      fontSize: 11,
                    }}
                  />
                  <ReferenceLine
                    y={103}
                    stroke="#EA580C"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Danger 103°F',
                      position: 'insideBottomRight',
                      fill: '#C2410C',
                      fontSize: 11,
                    }}
                  />
                  <ReferenceLine
                    y={125}
                    stroke="#DC2626"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Extreme Danger 125°F',
                      position: 'insideTopLeft',
                      fill: '#B91C1C',
                      fontSize: 11,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="heatIndexF"
                    name="NWS Heat Index (°F at 32°C)"
                    stroke="#1D4ED8"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    isAnimationActive={false}
                  />
                  {personA && (
                    <ReferenceDot
                      x={Math.max(10, Math.min(100, personA.humidityPct))}
                      y={Math.max(80, Math.min(145, personA.heatIndexF))}
                      r={6}
                      fill="#0D9488"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      label={{ value: 'Person A', position: 'top', fill: '#0F766E', fontSize: 11 }}
                    />
                  )}
                  {personB && (
                    <ReferenceDot
                      x={Math.max(10, Math.min(100, personB.humidityPct))}
                      y={Math.max(80, Math.min(145, personB.heatIndexF))}
                      r={6}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      label={{ value: 'Person B', position: 'bottom', fill: '#B91C1C', fontSize: 11 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Real-Time Session Heat Index Trend (°F)
              </h2>
              <p className="text-xs text-slate-500">
                Live apparent temperature across recent Person A &amp; Person B readings
              </p>
            </div>
            <div className="mt-4 h-48">
              {trendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Start simulation or submit manual inputs to track live heat index readings.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[70, 140]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <ReferenceLine y={103} stroke="#DC2626" strokeDasharray="4 4" />
                    <Line
                      type="monotone"
                      dataKey="heatIndexF"
                      name="Ambient Heat Index (°F)"
                      stroke="#EA580C"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Body Composition & Heat Index Log */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
          Weight Loss, BMI &amp; Heat Stress Tracking Log
        </h2>
        {readings.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No body composition readings yet. Start simulation or submit manual inputs for Person A and Person B.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3 text-right">Height</th>
                  <th className="py-2 pr-3 text-right">Weight (Loss%)</th>
                  <th className="py-2 pr-3 text-right">H2O / BMI</th>
                  <th className="py-2 pr-3 text-right">Temp / RH</th>
                  <th className="py-2 pr-3 text-right">Heat Index</th>
                  <th className="py-2 pr-3">Base NWS</th>
                  <th className="py-2">Personal Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...readings].reverse().slice(0, 12).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 pr-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                      {r.personId === 'PERSON_A' ? 'Person A' : 'Person B'}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {r.heightCm} cm
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-900 whitespace-nowrap">
                      {r.weightKg} kg ({r.weightLossPct}%)
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {r.bodyWaterPct}% / {r.bmi}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {r.tempC}°C / {r.humidityPct}%
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-blue-700 whitespace-nowrap">
                      {r.heatIndexF}°F ({r.heatIndexC}°C)
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-600 whitespace-nowrap">
                      {r.baseRisk}
                    </td>
                    <td className="py-2 whitespace-nowrap">
                      <StatusText status={r.personalRisk} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
