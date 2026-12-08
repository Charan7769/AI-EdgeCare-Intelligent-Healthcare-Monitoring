import React, { useState } from 'react';
import { FastForward, Play, RotateCcw, Send, Square } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IntervalControl } from '../components/IntervalControl.tsx';
import { StatusText } from '../components/StatusText.tsx';
import { type ArdsScenario, useEdgeCare } from '../context/EdgeCareContext.tsx';
import { validateArdsInput } from '../shared/validation.ts';

export function ArdsCaseStudyView() {
  const {
    snapshot,
    ardsRunning,
    setArdsRunning,
    ardsScenario,
    setArdsScenario,
    ardsIntervalMs,
    setArdsIntervalMs,
    sendArds,
    updateArdsThreshold,
    warmupArdsWindow,
    resetScope,
  } = useEdgeCare();

  const [mode, setMode] = useState<'simulation' | 'manual'>('simulation');
  const [spo2, setSpo2] = useState('91');
  const [fio2, setFio2] = useState('0.45');
  const [pulseRate, setPulseRate] = useState('94');
  const [perfusionIndex, setPerfusionIndex] = useState('3.2');
  const [signalStrength, setSignalStrength] = useState('86');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const readings = snapshot?.ards.readings ?? [];
  const latest = snapshot?.ards.latest ?? null;
  const goodWindowCount = snapshot?.ards.goodWindowCount ?? 0;
  const alertThresholdSf = snapshot?.ards.alertThresholdSf ?? 315;
  const ardsAlerts = (snapshot?.alerts ?? []).filter((a) => a.caseStudy === 'ARDS');

  const chartData = readings.slice(-45).map((r, index) => ({
    idx: index + 1,
    time: new Date(r.timestamp).toLocaleTimeString([], {
      minute: '2-digit',
      second: '2-digit',
    }),
    sfRatio: r.signalQuality === 'GOOD' ? r.sfRatio : null,
    medianSf: r.rollingMedianSf,
    spo2: r.spo2,
    pulseRate: r.pulseRate,
  }));

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const validation = validateArdsInput({
      patientId: 'PT-ICU-01',
      spo2,
      fio2,
      pulseRate,
      perfusionIndex,
      signalStrength,
      source: 'manual',
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setSubmitting(true);
    try {
      await sendArds(validation.value);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Case Study I · Pulse Oximeter Edge Analytics · S/F = SpO2 (%) / FiO2 (fraction)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Pulse Oximeter ARDS Screening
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
            onClick={() => void resetScope('ARDS')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Case I
          </button>
        </div>
      </div>

      {/* Live Metric Strip (6 KPIs including Pulse Rate) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Live SpO2</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? latest.spo2.toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">%</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Evaluated when ≤ 97%</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Live Pulse Rate</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? latest.pulseRate : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">bpm</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {latest
              ? latest.pulseRate > 100
                ? 'Elevated (tachycardic)'
                : latest.pulseRate < 60
                  ? 'Low (bradycardic)'
                  : 'Normal resting range'
              : 'Optical PPG heart rate'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Live FiO2</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? latest.fio2.toFixed(2) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">frac</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {latest ? `${Math.round(latest.fio2 * 100)}% inspired O2` : 'Room air = 0.21'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">30-Sample Median S/F</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-2xl font-semibold text-blue-700">
              {latest?.rollingMedianSf !== null && latest ? latest.rollingMedianSf.toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">({goodWindowCount}/30)</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Alert threshold ≤ {alertThresholdSf}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Signal Quality / PI</div>
          <div className="mt-1.5">
            {latest ? (
              <StatusText status={latest.signalQuality} compact />
            ) : (
              <span className="font-mono text-sm text-slate-400">Awaiting sensor</span>
            )}
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs text-slate-500">
            {latest
              ? `PI ${latest.perfusionIndex}% · Sig ${latest.signalStrength}%`
              : 'PI ≥ 1.0% & Sig ≥ 40%'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Screening Indicator</div>
          <div className="mt-1.5">
            {latest ? <StatusText status={latest.status} compact /> : <StatusText status="WARMING_UP" compact />}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {goodWindowCount < 30 ? `Need ${30 - goodWindowCount} more good` : 'Educational rule only'}
          </div>
        </div>
      </div>

      {/* Main Workspace Split: Controls + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          {mode === 'simulation' ? (
            <>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Pulse Oximeter Simulator
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Streams autocorrelated SpO2, pulse rate, FiO2, perfusion index, and signal strength every{' '}
                  {(ardsIntervalMs / 1000).toFixed(2)}s.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="ards-scenario"
                  className="block text-xs font-medium text-slate-700"
                >
                  Simulated Patient Oxygenation Profile
                </label>
                <select
                  id="ards-scenario"
                  value={ardsScenario}
                  onChange={(e) => setArdsScenario(e.target.value as ArdsScenario)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="normal">Normal Oxygenation (S/F &gt; {alertThresholdSf})</option>
                  <option value="mild">Mild Range (235 &lt; S/F ≤ {alertThresholdSf})</option>
                  <option value="moderate">Moderate Range (148 &lt; S/F ≤ 235)</option>
                  <option value="severe">Severe Range (S/F ≤ 148)</option>
                  <option value="deteriorating">Progressive Hypoxemia (Normal → Severe)</option>
                  <option value="noisy">Motion Artifact / Intermittent Poor Signal</option>
                </select>
              </div>

              <IntervalControl
                idPrefix="ards"
                intervalMs={ardsIntervalMs}
                onChange={setArdsIntervalMs}
              />

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setArdsRunning(!ardsRunning)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                    ardsRunning
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {ardsRunning ? (
                    <>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      Stop Oximeter Simulation
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start Oximeter Simulation
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void warmupArdsWindow(28)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  Fast-Fill 28 Good Readings (Observe Warm-Up → Classification)
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleManualSubmit} noValidate className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Manual Pulse Oximeter Input
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Test edge filtering for POOR_SIGNAL, SpO2 &gt; 97% ceiling, or ARDS screening thresholds.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="manual-spo2" className="block text-xs font-medium text-slate-700">
                    SpO2 (40–100%)
                  </label>
                  <input
                    id="manual-spo2"
                    type="number"
                    step="0.1"
                    value={spo2}
                    onChange={(e) => setSpo2(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.spo2)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.spo2 ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.spo2 && <p className="mt-1 text-[11px] text-red-700">{fieldErrors.spo2}</p>}
                </div>
                <div>
                  <label htmlFor="manual-fio2" className="block text-xs font-medium text-slate-700">
                    FiO2 (0.21–1.00)
                  </label>
                  <input
                    id="manual-fio2"
                    type="number"
                    step="0.01"
                    value={fio2}
                    onChange={(e) => setFio2(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.fio2)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.fio2 ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.fio2 && <p className="mt-1 text-[11px] text-red-700">{fieldErrors.fio2}</p>}
                </div>
                <div>
                  <label htmlFor="manual-pr" className="block text-xs font-medium text-slate-700">
                    Pulse Rate (35–220 bpm)
                  </label>
                  <input
                    id="manual-pr"
                    type="number"
                    step="1"
                    value={pulseRate}
                    onChange={(e) => setPulseRate(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.pulseRate)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.pulseRate ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.pulseRate && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.pulseRate}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="manual-pi" className="block text-xs font-medium text-slate-700">
                    Perfusion Index (0.05–25%)
                  </label>
                  <input
                    id="manual-pi"
                    type="number"
                    step="0.1"
                    value={perfusionIndex}
                    onChange={(e) => setPerfusionIndex(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.perfusionIndex)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.perfusionIndex ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.perfusionIndex && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.perfusionIndex}</p>
                  )}
                </div>
                <div className="col-span-2">
                  <label htmlFor="manual-sig" className="block text-xs font-medium text-slate-700">
                    Signal Strength (0–100%)
                  </label>
                  <input
                    id="manual-sig"
                    type="number"
                    step="1"
                    value={signalStrength}
                    onChange={(e) => setSignalStrength(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.signalStrength)}
                    className={`mt-1 w-full px-3 py-2 font-mono text-sm border rounded-lg ${
                      fieldErrors.signalStrength ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.signalStrength && (
                    <p className="mt-1 text-[11px] text-red-700">{fieldErrors.signalStrength}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSpo2('88');
                    setFio2('0.65');
                    setPulseRate('116');
                    setPerfusionIndex('2.8');
                    setSignalStrength('84');
                  }}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                >
                  Preset: Severe
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpo2('92');
                    setFio2('0.40');
                    setPulseRate('92');
                    setPerfusionIndex('0.4');
                    setSignalStrength('22');
                  }}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                >
                  Preset: Poor Signal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpo2('99');
                    setFio2('0.30');
                    setPulseRate('74');
                    setPerfusionIndex('4.1');
                    setSignalStrength('92');
                  }}
                  className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                >
                  Preset: SpO2 &gt; 97%
                </button>
              </div>

              {formError && <p className="text-xs text-red-700">{formError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Processing at Edge...' : 'Submit Oximeter Reading'}
              </button>
            </form>
          )}

          {/* Configurable Screening Alert Threshold & Rules Reference */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Configurable Alert Threshold (S/F)
              </h3>
              <span className="font-mono text-xs font-semibold text-blue-700">
                ≤ {alertThresholdSf}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={240}
                max={360}
                step={5}
                value={alertThresholdSf}
                onChange={(e) => void updateArdsThreshold(Number(e.target.value))}
                aria-label="Configurable ARDS S/F alert threshold"
                className="flex-1 accent-blue-700"
              />
              {alertThresholdSf !== 315 && (
                <button
                  type="button"
                  onClick={() => void updateArdsThreshold(315)}
                  className="px-2 py-1 text-[11px] text-slate-700 bg-slate-100 rounded hover:bg-slate-200 whitespace-nowrap"
                >
                  Default 315
                </button>
              )}
            </div>

            <div className="space-y-1.5 text-xs pt-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-teal-700 font-medium">NORMAL</span>
                <span className="font-mono tabular-nums text-slate-600">
                  S/F &gt; {alertThresholdSf}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-amber-700 font-medium">MILD_RANGE (Warning)</span>
                <span className="font-mono tabular-nums text-slate-600">
                  235 &lt; S/F ≤ {alertThresholdSf}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-orange-700 font-medium">MODERATE_RANGE (Danger)</span>
                <span className="font-mono tabular-nums text-slate-600">148 &lt; S/F ≤ 235</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-red-700 font-medium">SEVERE_RANGE (Critical)</span>
                <span className="font-mono tabular-nums text-slate-600">S/F ≤ 148</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 leading-relaxed space-y-1">
              <p>
                <span className="font-semibold text-slate-800">Screening Rule Logic:</span> Computes{' '}
                <span className="font-mono">S/F = SpO2 / FiO2</span> only when{' '}
                <span className="font-mono">SpO2 ≤ 97%</span> and signal quality is valid (
                <span className="font-mono">PI ≥ 1.0%</span>,{' '}
                <span className="font-mono">Sig ≥ 40%</span>). A 30-sample rolling median suppresses
                transient spikes.
              </p>
              <p className="text-amber-800">
                Educational screening indicator only — does not constitute a clinical ARDS diagnosis.
              </p>
            </div>
          </div>
        </div>

        {/* Charts Column: S/F Ratio + SpO2 & Pulse Rate */}
        <div className="xl:col-span-8 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Real-Time S/F Ratio &amp; 30-Sample Rolling Median
                </h2>
                <p className="text-xs text-slate-500">
                  Weak-signal readings (POOR_SIGNAL) are rejected before rolling median calculation
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs text-slate-600">
                Window: {goodWindowCount}/30 good readings
              </div>
            </div>

            <div className="mt-4 h-72">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Start the pulse oximeter simulation or enter manual readings to populate the S/F ratio chart.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 12, right: 20, left: 4, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[80, 480]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <ReferenceLine
                      y={alertThresholdSf}
                      stroke="#D97706"
                      strokeDasharray="4 4"
                      label={{
                        value: `Alert ≤ ${alertThresholdSf}`,
                        position: 'insideTopRight',
                        fill: '#B45309',
                        fontSize: 11,
                      }}
                    />
                    <ReferenceLine
                      y={235}
                      stroke="#EA580C"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Moderate ≤ 235',
                        position: 'insideTopRight',
                        fill: '#C2410C',
                        fontSize: 11,
                      }}
                    />
                    <ReferenceLine
                      y={148}
                      stroke="#DC2626"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Severe ≤ 148',
                        position: 'insideTopRight',
                        fill: '#B91C1C',
                        fontSize: 11,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sfRatio"
                      name="Instant S/F Ratio"
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                      dot={{ r: 2.5 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="medianSf"
                      name="Rolling Median S/F"
                      stroke="#1D4ED8"
                      strokeWidth={2.5}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Live SpO2 (%) &amp; Pulse Rate (bpm) Stream
              </h2>
              <p className="text-xs text-slate-500">
                Simultaneous oxygenation saturation and optical heart rate monitoring
              </p>
            </div>
            <div className="mt-4 h-48">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  SpO2 and pulse rate trend appears once readings arrive.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis yAxisId="spo2" domain={[75, 100]} tick={{ fontSize: 11, fill: '#0D9488' }} />
                    <YAxis
                      yAxisId="pr"
                      orientation="right"
                      domain={[50, 150]}
                      tick={{ fontSize: 11, fill: '#1D4ED8' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      yAxisId="spo2"
                      type="monotone"
                      dataKey="spo2"
                      name="SpO2 (%)"
                      stroke="#0D9488"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="pr"
                      type="monotone"
                      dataKey="pulseRate"
                      name="Pulse Rate (bpm)"
                      stroke="#1D4ED8"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Reading Stream + ARDS Alert History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Recent Oximeter Readings
          </h2>
          {readings.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No oximeter readings yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-2">Time</th>
                    <th className="py-2 pr-2 text-right">SpO2</th>
                    <th className="py-2 pr-2 text-right">PR</th>
                    <th className="py-2 pr-2 text-right">FiO2</th>
                    <th className="py-2 pr-2 text-right">S/F</th>
                    <th className="py-2 pr-2 text-right">Med S/F</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {[...readings].reverse().slice(0, 10).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-right text-slate-900">
                        {r.spo2.toFixed(1)}%
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-right text-slate-700">
                        {r.pulseRate}
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-right text-slate-700">
                        {r.fio2.toFixed(2)}
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-right font-medium text-slate-900">
                        {r.sfRatio.toFixed(1)}
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums text-right text-blue-700">
                        {r.rollingMedianSf !== null ? r.rollingMedianSf.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        <StatusText status={r.status} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            ARDS Screening Alert History
          </h2>
          {ardsAlerts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No ARDS alerts yet. Alerts trigger once 30 good readings yield a median S/F ≤{' '}
              {alertThresholdSf}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-2">Time</th>
                    <th className="py-2 pr-2">Severity Status</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {ardsAlerts.slice(0, 10).map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-2 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        <StatusText status={a.statusCode} compact />
                      </td>
                      <td className="py-2 text-slate-700">{a.metricSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
