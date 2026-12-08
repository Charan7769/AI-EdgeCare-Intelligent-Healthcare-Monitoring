import { ArrowRight, Cloud, CloudOff, Cpu, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useEdgeCare } from '../context/EdgeCareContext.tsx';

export function EdgeMonitorView() {
  const { snapshot, refresh, toggleCloudMode, ardsRunning, bpRunning, heatRunning } = useEdgeCare();

  const events = snapshot?.edgeEvents ?? [];
  const cloudMode = snapshot?.cloudSimulationMode ?? 'ONLINE_ENCRYPTED_SYNC';
  const isOffline = cloudMode === 'EDGE_AUTONOMOUS_OFFLINE';
  const metrics = snapshot?.serverMetrics;

  const avgPreprocess =
    events.length > 0
      ? (events.reduce((s, e) => s + e.preprocessMs, 0) / events.length).toFixed(2)
      : '0.00';
  const avgAnalytics =
    events.length > 0
      ? (events.reduce((s, e) => s + e.analyticsMs, 0) / events.length).toFixed(2)
      : '0.00';
  const avgTotal =
    events.length > 0
      ? (events.reduce((s, e) => s + e.totalLatencyMs, 0) / events.length).toFixed(2)
      : '0.00';
  const localAlertCount = events.filter((e) => e.localAlert).length;
  const totalRawBytes = events.reduce((s, e) => s + e.rawBytes, 0);
  const totalEncBytes = events.reduce((s, e) => s + e.encryptedSummaryBytes, 0);

  const latencyChartData = [...events]
    .slice(0, 24)
    .reverse()
    .map((e, idx) => ({
      seq: `#${idx + 1}`,
      device: e.deviceId,
      preprocessMs: e.preprocessMs,
      analyticsMs: e.analyticsMs,
    }));

  const apiActivity = metrics?.measured.recentApiActivity ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Edge-Computing Telemetry · Measured Node.js Process Metrics + Simulated Edge Gateway
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Edge Server Monitor
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => void toggleCloudMode('ONLINE_ENCRYPTED_SYNC')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !isOffline
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Cloud Link: Encrypted Sync
            </button>
            <button
              type="button"
              onClick={() => void toggleCloudMode('EDGE_AUTONOMOUS_OFFLINE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                isOffline
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CloudOff className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              Cloud Link: Simulated Offline
            </button>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {/* Transparency Banner */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-700 flex items-center gap-3">
        <Cpu className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold text-slate-900">Measured vs. Simulated Telemetry:</span>{' '}
          Left-hand server metrics below are directly measured from the running Node.js backend
          process (<code className="font-mono text-xs">process.cpuUsage()</code>,{' '}
          <code className="font-mono text-xs">process.memoryUsage()</code>, and Express middleware
          timings). Right-hand edge-gateway load and offline cloud-link status are educational
          simulations rather than physical hospital gateway hardware.
        </p>
      </div>

      {/* Measured Node.js Process Metrics vs Simulated Edge Gateway Metrics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Measured Backend Process Metrics (Actual Runtime)
              </h2>
              <p className="text-xs text-slate-500">
                Live readings from Node.js {metrics?.measured.nodeVersion ?? ''} · Uptime{' '}
                <span className="font-mono tabular-nums">{metrics?.measured.uptimeSec ?? 0}s</span>
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-teal-700">
              {metrics?.measured.serverStatus ?? 'HEALTHY'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Process CPU</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                {metrics ? `${metrics.measured.processCpuPct}%` : '—'}
              </div>
              <div className="text-[10px] text-slate-500">measured delta</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Heap / RSS Memory</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                {metrics ? `${metrics.measured.heapUsedMb} MB` : '—'}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                RSS {metrics?.measured.rssMb ?? 0} MB
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">API Request Count</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-blue-700">
                {metrics?.measured.totalApiRequests ?? 0}
              </div>
              <div className="text-[10px] text-slate-500">since boot</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Avg API Latency</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                {metrics ? `${metrics.measured.avgApiLatencyMs} ms` : '—'}
              </div>
              <div className="text-[10px] text-slate-500">measured HTTP</div>
            </div>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Simulated Edge-Gateway Indicators
              </h2>
              <p className="text-xs text-slate-500">
                Educational resource estimates for a compact ward gateway
              </p>
            </div>
            <span className="font-mono text-[11px] font-medium text-amber-700">SIMULATED</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Sim. Gateway CPU</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                {metrics ? `${metrics.simulated.edgeGatewayCpuPct}%` : '—'}
              </div>
              <div className="text-[10px] text-slate-500">estimated load</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Sim. Gateway RAM</div>
              <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                {metrics ? `${metrics.simulated.edgeGatewayMemPct}%` : '—'}
              </div>
              <div className="text-[10px] text-slate-500">estimated footprint</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Processing Status</div>
              <div className="mt-1 font-mono text-xs font-semibold text-blue-700">
                {metrics?.simulated.processingState ?? 'IDLE_READY'}
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-[11px] text-slate-500">Cloud Link Mode</div>
              <div
                className={`mt-1 font-mono text-xs font-semibold ${
                  isOffline ? 'text-amber-700' : 'text-teal-700'
                }`}
              >
                {isOffline ? 'OFFLINE_LOCAL' : 'ENCRYPTED_SYNC'}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 5-Stage Edge Pipeline Architecture Flow */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-sm font-semibold text-slate-900 pb-4 border-b border-slate-100">
          Simulated 5-Stage Edge Processing Pipeline
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div className="text-xs font-semibold text-slate-900">1. Virtual Devices</div>
            <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-600">
              <div>OXI-EDGE-01: {ardsRunning ? 'Streaming' : 'Idle'}</div>
              <div>NIBP-EDGE-02: {bpRunning ? 'Streaming' : 'Idle'}</div>
              <div>BIA-SCALE-A/B: {heatRunning ? 'Streaming' : 'Idle'}</div>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span>2. Preprocessing</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 hidden md:block" aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-lg font-semibold text-slate-900">
              {avgPreprocess} <span className="text-xs font-normal text-slate-500">ms</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Pseudonymise, filter noise, compute MAP/BMI/°F
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span>3. Edge Analytics</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 hidden md:block" aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-lg font-semibold text-blue-700">
              {avgAnalytics} <span className="text-xs font-normal text-slate-500">ms</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              30-med S/F, LogReg ML, NWS Heat Index
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span>4. Local Alerts</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 hidden md:block" aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono tabular-nums text-lg font-semibold text-slate-900">
              {localAlertCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Avg total latency: <span className="font-mono">{avgTotal} ms</span>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span>5. Cloud Summary</span>
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono text-xs font-semibold text-teal-700">
              {isOffline ? 'QUEUED LOCALLY' : 'ENCRYPTED SYNC'}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-500">
              Raw {(totalRawBytes / 1024).toFixed(1)} KB → Enc {(totalEncBytes / 1024).toFixed(1)} KB
            </div>
          </div>
        </div>
      </div>

      {/* Latency Breakdown Chart + Recent API Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Edge Processing Latency Breakdown (ms per Message)
            </h2>
            <p className="text-xs text-slate-500">
              Measured server-side execution time split between preprocessing and edge inference
            </p>
          </div>

          <div className="mt-4 h-64">
            {latencyChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                No edge messages processed yet. Start a simulator to observe live edge telemetry.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latencyChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="seq" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="ms" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="preprocessMs"
                    stackId="a"
                    name="Preprocessing (ms)"
                    fill="#0D9488"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="analyticsMs"
                    stackId="a"
                    name="Edge Analytics (ms)"
                    fill="#1D4ED8"
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Backend API Activity</h2>
              <p className="text-xs text-slate-500">
                Metadata only (method, route, HTTP status, measured ms)
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {apiActivity.length} recent
            </span>
          </div>
          {apiActivity.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No API requests logged yet.</p>
          ) : (
            <div className="mt-2 max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-2">Time</th>
                    <th className="py-2 pr-2">Route</th>
                    <th className="py-2 pr-2 text-right">Status</th>
                    <th className="py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {apiActivity.slice(0, 15).map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="py-1.5 pr-2 text-slate-500 whitespace-nowrap">
                        {new Date(req.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-1.5 pr-2 text-slate-800 truncate max-w-[170px]">
                        <span className="text-blue-700 font-semibold mr-1">{req.method}</span>
                        {req.path}
                      </td>
                      <td
                        className={`py-1.5 pr-2 text-right tabular-nums ${
                          req.statusCode >= 400 ? 'text-red-700' : 'text-teal-700'
                        }`}
                      >
                        {req.statusCode}
                      </td>
                      <td className="py-1.5 text-right tabular-nums text-slate-600 whitespace-nowrap">
                        {req.durationMs} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Live Edge Message Log Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Incoming Device Messages &amp; Encrypted Cloud Summaries
            </h2>
            <p className="text-xs text-slate-500">
              Most recent 25 telemetry frames processed by the simulated edge engine
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {events.length} logged
          </span>
        </div>

        {events.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Waiting for virtual device messages…
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Session</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Incoming Payload</th>
                  <th className="py-2 pr-3">Preprocessing</th>
                  <th className="py-2 pr-3">Edge Output</th>
                  <th className="py-2 pr-3 text-right">Latency</th>
                  <th className="py-2">Encrypted Summary / Cloud</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {events.slice(0, 25).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">
                      {ev.sessionId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                      {ev.deviceId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                      {ev.rawPreview}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{ev.preprocessSummary}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-900 whitespace-nowrap">
                      {ev.analyticsResult}
                      {ev.localAlert && (
                        <span className="ml-1.5 text-red-700 font-semibold">[LOCAL ALERT]</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {ev.totalLatencyMs.toFixed(2)} ms
                    </td>
                    <td className="py-2.5 font-mono text-[11px] whitespace-nowrap">
                      <span className="text-blue-700">{ev.cloudSummaryHash}</span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span
                        className={
                          ev.cloudStatus === 'SYNCED_ENCRYPTED_SUMMARY'
                            ? 'text-teal-700'
                            : 'text-amber-700'
                        }
                      >
                        {ev.cloudStatus === 'SYNCED_ENCRYPTED_SUMMARY' ? 'Synced' : 'Queued'}
                      </span>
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
