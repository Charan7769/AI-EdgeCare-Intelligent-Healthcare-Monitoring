import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  HeartPulse,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Square,
  ThermometerSun,
} from 'lucide-react';
import { StatusText } from '../components/StatusText.tsx';
import { useEdgeCare } from '../context/EdgeCareContext.tsx';
import { EDUCATIONAL_DISCLAIMER, type NavSection } from '../shared/types.ts';

interface OverviewViewProps {
  onNavigate: (section: NavSection) => void;
}

export function OverviewView({ onNavigate }: OverviewViewProps) {
  const {
    snapshot,
    ardsRunning,
    setArdsRunning,
    ardsIntervalMs,
    bpRunning,
    setBpRunning,
    bpIntervalMs,
    heatRunning,
    setHeatRunning,
    heatIntervalMs,
    createNewSession,
    loadSampleSession,
    resetScope,
  } = useEdgeCare();

  const ardsLatest = snapshot?.ards.latest ?? null;
  const bpLatest = snapshot?.bp.latest ?? null;
  const personA = snapshot?.heat.latestByPerson.PERSON_A ?? null;
  const personB = snapshot?.heat.latestByPerson.PERSON_B ?? null;
  const alerts = snapshot?.alerts ?? [];
  const edgeEvents = snapshot?.edgeEvents ?? [];
  const sessions = snapshot?.sessions ?? [];
  const activeSessionId = snapshot?.activeSessionId ?? 'SES-DEMO-01';
  const serverStatus = snapshot?.serverMetrics?.measured.serverStatus ?? 'HEALTHY';
  const totalApiReqs = snapshot?.serverMetrics?.measured.totalApiRequests ?? 0;

  const avgLatency =
    edgeEvents.length > 0
      ? (
          edgeEvents.reduce((acc, e) => acc + e.totalLatencyMs, 0) / edgeEvents.length
        ).toFixed(2)
      : '0.00';

  const activeSims = [ardsRunning, bpRunning, heatRunning].filter(Boolean).length;
  const totalReadings =
    (snapshot?.ards.readings.length ?? 0) +
    (snapshot?.bp.readings.length ?? 0) +
    (snapshot?.heat.readings.length ?? 0);

  const toggleAllSimulations = () => {
    const startAll = activeSims < 3;
    setArdsRunning(startAll);
    setBpRunning(startAll);
    setHeatRunning(startAll);
  };

  return (
    <div className="space-y-6">
      {/* Page header & primary workspace actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            23CIT73 – AI Edge Computing · Module V Case Studies · Active Session{' '}
            <span className="font-mono text-slate-800">{activeSessionId}</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Unified Edge Healthcare Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAllSimulations}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeSims === 3
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {activeSims === 3 ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Stop All Simulations
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Start All Simulations
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void createNewSession()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Session
          </button>
          <button
            type="button"
            onClick={() => void loadSampleSession()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Load Sample Session
          </button>
          <button
            type="button"
            onClick={() => void resetScope('ALL')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset All
          </button>
        </div>
      </div>

      {/* Verbatim Educational & Safety Disclaimer */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-xs sm:text-sm text-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-900">Educational &amp; Safety Disclaimer:</span>{' '}
          {EDUCATIONAL_DISCLAIMER}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('academic')}
          className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
        >
          Academic Concepts →
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Active Monitoring Sessions</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-semibold text-slate-900">
              {sessions.length}
            </span>
            <span className="font-mono text-xs text-blue-700">{activeSessionId}</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums text-slate-700">{activeSims}/3</span> simulators streaming ·{' '}
            <span className="font-mono tabular-nums text-slate-700">{totalReadings}</span> readings
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Edge System &amp; Vault Status</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-teal-700">{serverStatus}</span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {snapshot?.vaultCount ?? 0} encrypted
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            AES-256-GCM SQLite ·{' '}
            <span className="font-mono text-slate-700">
              {snapshot?.cloudSimulationMode === 'EDGE_AUTONOMOUS_OFFLINE'
                ? 'Offline Mode'
                : 'Encrypted Sync'}
            </span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Active Local Edge Alerts</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-semibold text-slate-900">
              {alerts.length}
            </span>
            <span className="font-mono text-xs text-slate-500">rule-evaluated</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            ARDS: {alerts.filter((a) => a.caseStudy === 'ARDS').length} · BP:{' '}
            {alerts.filter((a) => a.caseStudy === 'BP').length} · Heat:{' '}
            {alerts.filter((a) => a.caseStudy === 'HEAT').length}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Mean Edge Analytics Latency</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-3xl font-semibold text-slate-900">
              {avgLatency}
            </span>
            <span className="font-mono text-xs text-slate-500">ms / reading</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Measured API calls:{' '}
            <span className="font-mono tabular-nums text-slate-700">{totalApiReqs}</span>
          </p>
        </div>
      </div>

      {/* Three Case Study Summary Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Case Study I */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Case Study I · Pulse Oximeter</p>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  ARDS Screening (S/F Ratio)
                </h2>
              </div>
              <Activity className="h-5 w-5 text-blue-700 shrink-0" aria-hidden="true" />
            </div>

            <div className="py-3 border-y border-slate-100 grid grid-cols-3 gap-2">
              <div>
                <div className="text-[11px] text-slate-500">SpO2 / FiO2</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {ardsLatest ? `${ardsLatest.spo2}% / ${ardsLatest.fio2.toFixed(2)}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Pulse Rate</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {ardsLatest ? `${ardsLatest.pulseRate} bpm` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Median S/F</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-blue-700">
                  {ardsLatest?.rollingMedianSf !== null && ardsLatest
                    ? ardsLatest.rollingMedianSf.toFixed(1)
                    : '—'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Window:{' '}
                <span className="font-mono tabular-nums text-slate-900">
                  {snapshot?.ards.goodWindowCount ?? 0}/30
                </span>
              </span>
              {ardsLatest ? (
                <StatusText status={ardsLatest.status} compact />
              ) : (
                <span className="font-mono text-slate-400">No readings yet</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setArdsRunning(!ardsRunning)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  ardsRunning
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {ardsRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {ardsRunning ? 'Stop' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => void resetScope('ARDS')}
                title="Reset Case Study I only"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
              <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                {(ardsIntervalMs / 1000).toFixed(1)}s
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ards')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Open Case I
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Case Study II */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Case Study II · Blood Pressure</p>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  Hypotension Prediction
                </h2>
              </div>
              <HeartPulse className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            </div>

            <div className="py-3 border-y border-slate-100 grid grid-cols-3 gap-2">
              <div>
                <div className="text-[11px] text-slate-500">BP (MAP)</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {bpLatest ? `${bpLatest.sbp}/${bpLatest.dbp}` : '—'}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {bpLatest ? `MAP ${bpLatest.map}` : ''}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">HR / PP</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {bpLatest ? `${bpLatest.heartRate} bpm` : '—'}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  {bpLatest ? `PP ${bpLatest.pulsePressure}` : ''}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">5-Min Risk</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-blue-700">
                  {bpLatest ? `${(bpLatest.riskProbability * 100).toFixed(1)}%` : '—'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Window:{' '}
                <span className="font-mono tabular-nums text-slate-900">
                  {snapshot?.bp.windowCount ?? 0}/10
                </span>
              </span>
              {bpLatest ? (
                <StatusText status={bpLatest.status} compact />
              ) : (
                <span className="font-mono text-slate-400">No readings yet</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBpRunning(!bpRunning)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  bpRunning
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {bpRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {bpRunning ? 'Stop' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => void resetScope('BP')}
                title="Reset Case Study II only"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
              <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                {(bpIntervalMs / 1000).toFixed(1)}s
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bp')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Open Case II
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Case Study III */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">Case Study III · Body Scale</p>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  NWS Heat Index &amp; Hydration
                </h2>
              </div>
              <ThermometerSun className="h-5 w-5 text-amber-600 shrink-0" aria-hidden="true" />
            </div>

            <div className="py-3 border-y border-slate-100 grid grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] text-slate-500">Person A (BMI {personA?.bmi ?? '—'})</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {personA ? `${personA.heatIndexF}°F (${personA.heatIndexC}°C)` : '—'}
                </div>
                <div className="mt-0.5">
                  {personA ? (
                    <StatusText status={personA.personalRisk} compact />
                  ) : (
                    <span className="font-mono text-xs text-slate-400">Idle</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Person B (BMI {personB?.bmi ?? '—'})</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {personB ? `${personB.heatIndexF}°F (${personB.heatIndexC}°C)` : '—'}
                </div>
                <div className="mt-0.5">
                  {personB ? (
                    <StatusText status={personB.personalRisk} compact />
                  ) : (
                    <span className="font-mono text-xs text-slate-400">Idle</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Total samples:{' '}
                <span className="font-mono tabular-nums text-slate-900">
                  {snapshot?.heat.readings.length ?? 0}
                </span>
              </span>
              <span>NWS Rothfusz + Escalation</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHeatRunning(!heatRunning)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  heatRunning
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {heatRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {heatRunning ? 'Stop' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => void resetScope('HEAT')}
                title="Reset Case Study III only"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
              <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                {(heatIntervalMs / 1000).toFixed(1)}s
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('heat')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Open Case III
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Split: Recent Alerts + Recent Monitoring Activity + Quick Links */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-6">
          {/* Active Edge Alerts */}
          <div>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Active &amp; Recent Edge Alerts</h2>
                <p className="text-xs text-slate-500">
                  Generated locally by rule and regression models across all case studies
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Full Report →
              </button>
            </div>

            {alerts.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No threshold alerts recorded. Start a simulation or click Load Sample Session.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Case</th>
                      <th className="py-2 pr-3">Session</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {alerts.slice(0, 6).map((alert) => (
                      <tr key={alert.id} className="hover:bg-slate-50/70">
                        <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2 pr-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                          {alert.caseStudy}
                        </td>
                        <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                          {alert.sessionId}
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <StatusText status={alert.statusCode} compact />
                        </td>
                        <td className="py-2 text-slate-700">{alert.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Monitoring Activity */}
          <div>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent Monitoring Activity</h2>
                <p className="text-xs text-slate-500">
                  Latest processed readings from pulse oximeter, BP monitor, and body composition scale
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('edge')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Edge Monitor →
              </button>
            </div>
            {edgeEvents.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">No monitoring activity yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Device</th>
                      <th className="py-2 pr-3">Sensor Payload</th>
                      <th className="py-2">Edge Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {edgeEvents.slice(0, 6).map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2 pr-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                          {ev.deviceId}
                        </td>
                        <td className="py-2 pr-3 font-mono text-slate-600">{ev.rawPreview}</td>
                        <td className="py-2 text-slate-800 font-medium">{ev.analyticsResult}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Security & Edge Summary */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Security &amp; Edge Computing Pipeline
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every simulated sensor reading is pseudonymised with server-side HMAC-SHA256, evaluated locally for low-latency alerts, and stored in SQLite encrypted with AES-256-GCM.
            </p>
            <div className="space-y-3 pt-3 border-t border-slate-100 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Active Session</span>
                <span className="font-mono font-medium text-slate-900">{activeSessionId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Edge Pipeline Events</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {edgeEvents.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Encrypted Vault Entries</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {snapshot?.vaultCount ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Verified / Tampered Records</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {snapshot?.vaultStats.verified ?? 0} /{' '}
                  <span
                    className={
                      (snapshot?.vaultStats.tampered ?? 0) > 0 ? 'text-red-700' : 'text-teal-700'
                    }
                  >
                    {snapshot?.vaultStats.tampered ?? 0}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Homomorphic Aggregation</span>
                <span className="font-mono text-xs font-medium text-teal-700">
                  Paillier Ready (Keys Server-Only)
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('security')}
              className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                Healthcare Data Security Lab
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('edge')}
              className="w-full inline-flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Cpu className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Edge Server Monitor &amp; Telemetry
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
