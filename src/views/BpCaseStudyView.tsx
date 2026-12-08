import React, { useState } from 'react';
import { Play, RotateCcw, Send, Square } from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { type BpScenario, useEdgeCare } from '../context/EdgeCareContext.tsx';
import { validateBpInput } from '../shared/validation.ts';

export function BpCaseStudyView() {
  const {
    snapshot,
    bpRunning,
    setBpRunning,
    bpScenario,
    setBpScenario,
    bpIntervalMs,
    setBpIntervalMs,
    sendBp,
    resetScope,
  } = useEdgeCare();

  const [mode, setMode] = useState<'simulation' | 'manual'>('simulation');
  const [sbp, setSbp] = useState('102');
  const [dbp, setDbp] = useState('64');
  const [heartRate, setHeartRate] = useState('88');
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const readings = snapshot?.bp.readings ?? [];
  const latest = snapshot?.bp.latest ?? null;
  const perf = snapshot?.bp.modelPerformance ?? null;
  const bpAlerts = (snapshot?.alerts ?? []).filter((a) => a.caseStudy === 'BP');

  const sbpNum = Number(sbp);
  const dbpNum = Number(dbp);
  const hrNum = Number(heartRate);
  const previewMap =
    Number.isFinite(sbpNum) && Number.isFinite(dbpNum)
      ? ((sbpNum + 2 * dbpNum) / 3).toFixed(1)
      : '—';
  const previewPp =
    Number.isFinite(sbpNum) && Number.isFinite(dbpNum) && sbpNum > dbpNum
      ? (sbpNum - dbpNum).toFixed(1)
      : '—';
  const previewSi =
    Number.isFinite(sbpNum) && sbpNum > 0 && Number.isFinite(hrNum)
      ? (hrNum / sbpNum).toFixed(2)
      : '—';

  const chartData = readings.slice(-40).map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], {
      minute: '2-digit',
      second: '2-digit',
    }),
    sbp: r.sbp,
    dbp: r.dbp,
    map: r.map,
    heartRate: r.heartRate,
    pulsePressure: r.pulsePressure,
    riskPct: Number((r.riskProbability * 100).toFixed(1)),
  }));

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const validation = validateBpInput({
      patientId: 'PT-WARD-04',
      sbp,
      dbp,
      heartRate,
      source: 'manual',
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setSubmitting(true);
    try {
      await sendBp(validation.value);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to submit reading.');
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
            Case Study II · Blood Pressure Edge ML · MAP = (SBP + 2 × DBP) / 3 · Pulse Pressure = SBP − DBP
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Blood Pressure Hypotension Prediction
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
            onClick={() => void resetScope('BP')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Case II
          </button>
        </div>
      </div>

      {/* Live KPI Cards (6-card strip including Pulse Pressure, Heart Rate, and Shock Index) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">SBP / DBP</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? `${latest.sbp.toFixed(0)}/${latest.dbp.toFixed(0)}` : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">mmHg</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Systolic / Diastolic</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Mean Arterial Pressure</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span
              className={`font-mono tabular-nums text-2xl font-semibold ${
                latest && latest.map < 65 ? 'text-red-700' : 'text-blue-700'
              }`}
            >
              {latest ? latest.map.toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">mmHg</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Alert threshold &lt; 65</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Pulse Pressure (PP)</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span
              className={`font-mono tabular-nums text-2xl font-semibold ${
                latest && latest.pulsePressure < 25 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {latest ? latest.pulsePressure.toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">mmHg</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">SBP − DBP (Narrow &lt; 25)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Heart Rate · Shock Index</div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? latest.heartRate : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">bpm</span>
          </div>
          <div className="mt-1 font-mono tabular-nums text-xs text-slate-500">
            {latest ? `SI (HR/SBP): ${latest.shockIndex.toFixed(2)}` : 'SI = HR / SBP'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">5-Min Risk Probability</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {latest ? (latest.riskProbability * 100).toFixed(1) : '—'}
            </span>
            <span className="font-mono text-xs text-slate-400">%</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Synthetic model score</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Prediction Status</div>
          <div className="mt-1.5">
            {latest ? <StatusText status={latest.status} compact /> : <StatusText status="WARMING_UP" compact />}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Window: {snapshot?.bp.windowCount ?? 0}/10 readings
          </div>
        </div>
      </div>

      {/* Main Split: Controls + 6 Window Features + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            {mode === 'simulation' ? (
              <>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Blood Pressure Monitor Simulator
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Streams coupled SBP, DBP, and baroreceptor-linked heart rate every{' '}
                    {(bpIntervalMs / 1000).toFixed(2)}s and updates the 10-reading feature window.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="bp-scenario" className="block text-xs font-medium text-slate-700">
                    Simulated Hemodynamic Trajectory
                  </label>
                  <select
                    id="bp-scenario"
                    value={bpScenario}
                    onChange={(e) => setBpScenario(e.target.value as BpScenario)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="stable">Stable Normotensive (MAP ~85–92 mmHg)</option>
                    <option value="declining">Gradual MAP Drift (Triggers RISK_NEXT_5_MIN)</option>
                    <option value="acute_hypotension">Acute Drop Below 65 mmHg (HYPOTENSION_NOW)</option>
                  </select>
                </div>

                <IntervalControl
                  idPrefix="bp"
                  intervalMs={bpIntervalMs}
                  onChange={setBpIntervalMs}
                />

                <button
                  type="button"
                  onClick={() => setBpRunning(!bpRunning)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                    bpRunning
                      ? 'bg-slate-900 text-white hover:bg-slate-800'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {bpRunning ? (
                    <>
                      <Square className="h-4 w-4" aria-hidden="true" />
                      Stop BP Simulation
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start BP Simulation
                    </>
                  )}
                </button>
              </>
            ) : (
              <form onSubmit={handleManualSubmit} noValidate className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Manual BP Input</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter systolic BP, diastolic BP, and heart rate to compute MAP, pulse pressure, and risk.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="manual-sbp" className="block text-xs font-medium text-slate-700">
                      SBP (mmHg)
                    </label>
                    <input
                      id="manual-sbp"
                      type="number"
                      step="1"
                      value={sbp}
                      onChange={(e) => setSbp(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.sbp)}
                      className={`mt-1 w-full px-2.5 py-2 font-mono text-sm border rounded-lg ${
                        fieldErrors.sbp ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.sbp && <p className="mt-1 text-[11px] text-red-700">{fieldErrors.sbp}</p>}
                  </div>
                  <div>
                    <label htmlFor="manual-dbp" className="block text-xs font-medium text-slate-700">
                      DBP (mmHg)
                    </label>
                    <input
                      id="manual-dbp"
                      type="number"
                      step="1"
                      value={dbp}
                      onChange={(e) => setDbp(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.dbp)}
                      className={`mt-1 w-full px-2.5 py-2 font-mono text-sm border rounded-lg ${
                        fieldErrors.dbp ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.dbp && <p className="mt-1 text-[11px] text-red-700">{fieldErrors.dbp}</p>}
                  </div>
                  <div>
                    <label htmlFor="manual-hr" className="block text-xs font-medium text-slate-700">
                      HR (bpm)
                    </label>
                    <input
                      id="manual-hr"
                      type="number"
                      step="1"
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.heartRate)}
                      className={`mt-1 w-full px-2.5 py-2 font-mono text-sm border rounded-lg ${
                        fieldErrors.heartRate ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.heartRate && (
                      <p className="mt-1 text-[11px] text-red-700">{fieldErrors.heartRate}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs py-2 px-3 bg-slate-50 border border-slate-200 rounded-md">
                  <div>
                    <span className="block text-[10px] text-slate-500">MAP</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {previewMap}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">Pulse Press.</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {previewPp}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">Shock Index</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {previewSi}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSbp('118');
                      setDbp('76');
                      setHeartRate('72');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                  >
                    Normal (118/76)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSbp('94');
                      setDbp('58');
                      setHeartRate('98');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                  >
                    Borderline (94/58)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSbp('82');
                      setDbp('50');
                      setHeartRate('114');
                    }}
                    className="px-2.5 py-1 text-xs text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                  >
                    Hypotensive (82/50)
                  </button>
                </div>

                {formError && <p className="text-xs text-red-700">{formError}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Predicting...' : 'Submit BP Reading'}
                </button>
              </form>
            )}
          </div>

          {/* 6 Extracted Rolling Window Features + Formulas */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                10-Reading Window Feature Vector
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Extracted at the edge for logistic regression inference
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div>
                <dt className="text-slate-500">Latest MAP</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest ? `${latest.features.latest} mmHg` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Window Mean</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest ? `${latest.features.mean} mmHg` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Window Minimum</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest ? `${latest.features.min} mmHg` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Spread (Max−Min)</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest ? `${latest.features.spread} mmHg` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Trend Slope</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest ? `${latest.features.slope} /step` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Recent Change</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {latest
                    ? `${latest.features.recentChange > 0 ? '+' : ''}${latest.features.recentChange} mmHg`
                    : '—'}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-600 leading-relaxed space-y-1">
              <p>
                <span className="font-semibold text-slate-800">Threshold &amp; Formula Logic:</span>{' '}
                <span className="font-mono">MAP = (SBP + 2×DBP)/3</span>,{' '}
                <span className="font-mono">PP = SBP − DBP</span>,{' '}
                <span className="font-mono">SI = HR / SBP</span>. Immediate{' '}
                <span className="font-mono text-red-700">HYPOTENSION_NOW</span> fires when{' '}
                <span className="font-mono">MAP &lt; 65 mmHg</span>;{' '}
                <span className="font-mono text-amber-700">RISK_NEXT_5_MIN</span> fires when
                logistic regression score <span className="font-mono">P ≥ 50%</span>.
              </p>
            </div>
          </div>
        </div>

        {/* Charts Column */}
        <div className="xl:col-span-8 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Blood Pressure, MAP &amp; Heart Rate Trend
                </h2>
                <p className="text-xs text-slate-500">
                  Live SBP, DBP, MAP (dashed threshold at 65 mmHg), and compensatory heart rate
                </p>
              </div>
            </div>
            <div className="mt-4 h-64">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Start the blood pressure simulator or submit readings to plot live trends.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[35, 165]} tick={{ fontSize: 11, fill: '#64748B' }} />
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
                      y={65}
                      stroke="#DC2626"
                      strokeDasharray="4 4"
                      label={{
                        value: 'MAP 65 mmHg',
                        position: 'insideTopRight',
                        fill: '#B91C1C',
                        fontSize: 11,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sbp"
                      name="SBP (mmHg)"
                      stroke="#64748B"
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="dbp"
                      name="DBP (mmHg)"
                      stroke="#94A3B8"
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="map"
                      name="MAP (mmHg)"
                      stroke="#1D4ED8"
                      strokeWidth={2.5}
                      dot={{ r: 2.5 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="heartRate"
                      name="Heart Rate (bpm)"
                      stroke="#0D9488"
                      strokeWidth={1.75}
                      strokeDasharray="3 3"
                      dot={false}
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
                5-Minute Hypotension Risk Probability (%)
              </h2>
              <p className="text-xs text-slate-500">
                Edge logistic regression probability curve (educational alert threshold ≥ 50%)
              </p>
            </div>
            <div className="mt-4 h-48">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Probability timeline appears once readings arrive.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceLine
                      y={50}
                      stroke="#EA580C"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Risk Threshold 50%',
                        position: 'insideTopRight',
                        fill: '#C2410C',
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="riskPct"
                      name="Risk Probability (%)"
                      stroke="#0D9488"
                      fill="#0D9488"
                      fillOpacity={0.14}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reading History Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
          Recent Blood Pressure &amp; Hemodynamic Readings
        </h2>
        {readings.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No blood pressure readings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3 text-right">SBP/DBP</th>
                  <th className="py-2 pr-3 text-right">MAP</th>
                  <th className="py-2 pr-3 text-right">Pulse Press.</th>
                  <th className="py-2 pr-3 text-right">Heart Rate</th>
                  <th className="py-2 pr-3 text-right">Shock Idx</th>
                  <th className="py-2 pr-3 text-right">Risk Prob.</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...readings].reverse().slice(0, 10).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-900">
                      {r.sbp}/{r.dbp}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-blue-700">
                      {r.map} mmHg
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700">
                      {r.pulsePressure} mmHg
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700">
                      {r.heartRate} bpm
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-700">
                      {r.shockIndex.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-900">
                      {(r.riskProbability * 100).toFixed(1)}%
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

      {/* Synthetic Model Performance + Alert History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {perf && (
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Logistic Regression Performance (Synthetic Dataset Only)
              </h2>
              <p className="mt-1 text-xs text-slate-600">{perf.datasetDescription}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] text-slate-500">Accuracy</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {perf.accuracy}%
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] text-slate-500">Precision</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {perf.precision}%
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] text-slate-500">Recall</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {perf.recall}%
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] text-slate-500">F1 Score</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {perf.f1Score}%
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-[11px] text-slate-500">ROC-AUC</div>
                <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-blue-700">
                  {perf.rocAuc}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <h3 className="font-semibold text-slate-800 mb-2">
                  Hold-Out Confusion Matrix (N={perf.testCount})
                </h3>
                <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                    TP: <span className="font-semibold text-teal-700">{perf.confusionMatrix.tp}</span>
                  </div>
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                    FP: <span className="font-semibold text-amber-700">{perf.confusionMatrix.fp}</span>
                  </div>
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                    FN: <span className="font-semibold text-red-700">{perf.confusionMatrix.fn}</span>
                  </div>
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                    TN: <span className="font-semibold text-slate-900">{perf.confusionMatrix.tn}</span>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 mb-2">
                  Learned Standardized Weights
                </h3>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono tabular-nums text-[11px] text-slate-700">
                  <span>Bias: {perf.weights.intercept}</span>
                  <span>Latest: {perf.weights.latest}</span>
                  <span>Mean: {perf.weights.mean}</span>
                  <span>Min: {perf.weights.min}</span>
                  <span>Spread: {perf.weights.spread}</span>
                  <span>Slope: {perf.weights.slope}</span>
                  <span>Recent Δ: {perf.weights.recentChange}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              {perf.disclaimer}
            </p>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Hypotension Alert History
          </h2>
          {bpAlerts.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No hypotension alerts recorded. Alerts trigger on RISK_NEXT_5_MIN (P ≥ 50%) or HYPOTENSION_NOW (MAP &lt; 65 mmHg).
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-2">Time</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2">Metrics</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {bpAlerts.slice(0, 10).map((a) => (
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
