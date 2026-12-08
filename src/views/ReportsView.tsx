import { useMemo, useState } from 'react';
import { Database, Download, FileText } from 'lucide-react';
import { StatusText } from '../components/StatusText.tsx';
import { useEdgeCare } from '../context/EdgeCareContext.tsx';
import { downloadCsv } from '../lib/api.ts';
import { EDUCATIONAL_DISCLAIMER } from '../shared/types.ts';

type ReportTab = 'ards' | 'bp' | 'heat' | 'alerts' | 'edge';

function computeStats(values: number[]): { min: string; mean: string; max: string } {
  if (values.length === 0) return { min: '—', mean: '—', max: '—' };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    min: min.toFixed(1),
    mean: mean.toFixed(1),
    max: max.toFixed(1),
  };
}

export function ReportsView() {
  const { snapshot, loadSampleSession } = useEdgeCare();
  const [activeTab, setActiveTab] = useState<ReportTab>('ards');
  const [selectedSession, setSelectedSession] = useState<string>('ALL');
  const [showGeneratedReport, setShowGeneratedReport] = useState(false);

  const sessions = snapshot?.sessions ?? [];
  const effectiveSession =
    selectedSession === 'ALL' || sessions.includes(selectedSession) ? selectedSession : 'ALL';

  const ardsAll = snapshot?.ards.readings ?? [];
  const bpAll = snapshot?.bp.readings ?? [];
  const heatAll = snapshot?.heat.readings ?? [];
  const alertsAll = snapshot?.alerts ?? [];
  const edgeAll = snapshot?.edgeEvents ?? [];

  const ards = useMemo(
    () => (effectiveSession === 'ALL' ? ardsAll : ardsAll.filter((r) => r.sessionId === effectiveSession)),
    [ardsAll, effectiveSession],
  );
  const bp = useMemo(
    () => (effectiveSession === 'ALL' ? bpAll : bpAll.filter((r) => r.sessionId === effectiveSession)),
    [bpAll, effectiveSession],
  );
  const heat = useMemo(
    () => (effectiveSession === 'ALL' ? heatAll : heatAll.filter((r) => r.sessionId === effectiveSession)),
    [heatAll, effectiveSession],
  );
  const alerts = useMemo(
    () => (effectiveSession === 'ALL' ? alertsAll : alertsAll.filter((r) => r.sessionId === effectiveSession)),
    [alertsAll, effectiveSession],
  );
  const edge = useMemo(
    () => (effectiveSession === 'ALL' ? edgeAll : edgeAll.filter((r) => r.sessionId === effectiveSession)),
    [edgeAll, effectiveSession],
  );

  // Summary statistics across filtered records
  const ardsSpo2Stats = computeStats(ards.map((r) => r.spo2));
  const ardsSfStats = computeStats(ards.map((r) => r.sfRatio));
  const ardsAlertCount = ards.filter((r) => r.alertTriggered).length;

  const bpMapStats = computeStats(bp.map((r) => r.map));
  const bpPpStats = computeStats(bp.map((r) => r.pulsePressure));
  const bpAlertCount = bp.filter((r) => r.alertTriggered).length;

  const heatHiStats = computeStats(heat.map((r) => r.heatIndexF));
  const heatEscalatedCount = heat.filter((r) => r.escalated).length;

  const avgEdgeLatency =
    edge.length > 0
      ? (edge.reduce((s, e) => s + e.totalLatencyMs, 0) / edge.length).toFixed(2)
      : '0.00';

  const exportArdsCsv = () => {
    downloadCsv(
      `edgecare_case1_ards_${effectiveSession.toLowerCase()}.csv`,
      [
        'ID',
        'SessionID',
        'Timestamp',
        'PseudonymID',
        'SpO2_Pct',
        'PulseRate_bpm',
        'FiO2_Fraction',
        'PerfusionIndex',
        'SignalStrength',
        'SignalQuality',
        'SF_Ratio',
        'RollingGoodCount',
        'RollingMedianSF',
        'Status',
        'AlertTriggered',
        'Source',
        'LatencyMs',
      ],
      ards.map((r) => [
        r.id,
        r.sessionId,
        r.timestamp,
        r.pseudonymId,
        r.spo2,
        r.pulseRate,
        r.fio2,
        r.perfusionIndex,
        r.signalStrength,
        r.signalQuality,
        r.sfRatio,
        r.rollingCount,
        r.rollingMedianSf ?? '',
        r.status,
        r.alertTriggered,
        r.source,
        r.latencyMs,
      ]),
    );
  };

  const exportBpCsv = () => {
    downloadCsv(
      `edgecare_case2_bp_${effectiveSession.toLowerCase()}.csv`,
      [
        'ID',
        'SessionID',
        'Timestamp',
        'PseudonymID',
        'SBP_mmHg',
        'DBP_mmHg',
        'MAP_mmHg',
        'PulsePressure_mmHg',
        'HeartRate_bpm',
        'ShockIndex',
        'WindowMean',
        'WindowMin',
        'WindowSpread',
        'WindowSlope',
        'RecentChange',
        'RiskProbability',
        'Status',
        'AlertTriggered',
        'Source',
        'LatencyMs',
      ],
      bp.map((r) => [
        r.id,
        r.sessionId,
        r.timestamp,
        r.pseudonymId,
        r.sbp,
        r.dbp,
        r.map,
        r.pulsePressure,
        r.heartRate,
        r.shockIndex,
        r.features.mean,
        r.features.min,
        r.features.spread,
        r.features.slope,
        r.features.recentChange,
        r.riskProbability,
        r.status,
        r.alertTriggered,
        r.source,
        r.latencyMs,
      ]),
    );
  };

  const exportHeatCsv = () => {
    downloadCsv(
      `edgecare_case3_heat_${effectiveSession.toLowerCase()}.csv`,
      [
        'ID',
        'SessionID',
        'Timestamp',
        'PersonID',
        'PseudonymID',
        'HeightCm',
        'WeightKg',
        'BaselineWeightKg',
        'WeightLossPct',
        'BodyWaterPct',
        'BMI',
        'TempC',
        'TempF',
        'HumidityPct',
        'HeatIndexF',
        'HeatIndexC',
        'BaseRisk',
        'PersonalRisk',
        'Escalated',
        'EscalationReasons',
        'Source',
        'LatencyMs',
      ],
      heat.map((r) => [
        r.id,
        r.sessionId,
        r.timestamp,
        r.personId,
        r.pseudonymId,
        r.heightCm,
        r.weightKg,
        r.baselineWeightKg,
        r.weightLossPct,
        r.bodyWaterPct,
        r.bmi,
        r.tempC,
        r.tempF,
        r.humidityPct,
        r.heatIndexF,
        r.heatIndexC,
        r.baseRisk,
        r.personalRisk,
        r.escalated,
        r.escalationReasons.join('; '),
        r.source,
        r.latencyMs,
      ]),
    );
  };

  const exportAlertsCsv = () => {
    downloadCsv(
      `edgecare_alerts_${effectiveSession.toLowerCase()}.csv`,
      [
        'ID',
        'SessionID',
        'Timestamp',
        'CaseStudy',
        'PseudonymID',
        'Severity',
        'StatusCode',
        'MetricSummary',
        'Message',
      ],
      alerts.map((a) => [
        a.id,
        a.sessionId,
        a.timestamp,
        a.caseStudy,
        a.pseudonymId,
        a.severity,
        a.statusCode,
        a.metricSummary,
        a.message,
      ]),
    );
  };

  const exportEdgeCsv = () => {
    downloadCsv(
      `edgecare_edge_pipeline_${effectiveSession.toLowerCase()}.csv`,
      [
        'ID',
        'SessionID',
        'Timestamp',
        'DeviceID',
        'CaseStudy',
        'PseudonymID',
        'PreprocessMs',
        'AnalyticsMs',
        'TotalLatencyMs',
        'LocalAlert',
        'RawBytes',
        'EncryptedSummaryBytes',
        'CloudSummaryHash',
        'CloudStatus',
      ],
      edge.map((e) => [
        e.id,
        e.sessionId,
        e.timestamp,
        e.deviceId,
        e.caseStudy,
        e.pseudonymId,
        e.preprocessMs,
        e.analyticsMs,
        e.totalLatencyMs,
        e.localAlert,
        e.rawBytes,
        e.encryptedSummaryBytes,
        e.cloudSummaryHash,
        e.cloudStatus,
      ]),
    );
  };

  const exportSessionSummaryCsv = () => {
    downloadCsv(
      `edgecare_session_summary_${effectiveSession.toLowerCase()}.csv`,
      ['CaseStudy', 'SessionFilter', 'SampleCount', 'PrimaryMetricMean', 'PrimaryMetricMin', 'PrimaryMetricMax', 'AlertsOrEscalations'],
      [
        ['Case I: ARDS (S/F Ratio)', effectiveSession, ards.length, ardsSfStats.mean, ardsSfStats.min, ardsSfStats.max, ardsAlertCount],
        ['Case II: BP (MAP mmHg)', effectiveSession, bp.length, bpMapStats.mean, bpMapStats.min, bpMapStats.max, bpAlertCount],
        ['Case III: Heat Index (°F)', effectiveSession, heat.length, heatHiStats.mean, heatHiStats.min, heatHiStats.max, heatEscalatedCount],
        ['Edge Pipeline Latency (ms)', effectiveSession, edge.length, avgEdgeLatency, '', '', alerts.length],
      ],
    );
  };

  const exportActiveTab = () => {
    if (activeTab === 'ards') exportArdsCsv();
    else if (activeTab === 'bp') exportBpCsv();
    else if (activeTab === 'heat') exportHeatCsv();
    else if (activeTab === 'alerts') exportAlertsCsv();
    else exportEdgeCsv();
  };

  const tabs: Array<{ id: ReportTab; label: string; count: number }> = [
    { id: 'ards', label: 'Case I: ARDS', count: ards.length },
    { id: 'bp', label: 'Case II: BP Hypotension', count: bp.length },
    { id: 'heat', label: 'Case III: Heat Index', count: heat.length },
    { id: 'alerts', label: 'Local Alerts', count: alerts.length },
    { id: 'edge', label: 'Edge Telemetry', count: edge.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Unified Academic Results · Filterable by Session &amp; Case Study · Formula-Safe CSV Export
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Reports &amp; Results
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
            <label htmlFor="report-session-filter" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Session:
            </label>
            <select
              id="report-session-filter"
              value={effectiveSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="text-xs font-mono text-slate-900 bg-transparent focus:outline-none"
            >
              <option value="ALL">All Sessions ({sessions.length})</option>
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowGeneratedReport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            {showGeneratedReport ? 'Hide Summary Report' : 'Generate Summary Report'}
          </button>

          <button
            type="button"
            onClick={() => void loadSampleSession()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Load Sample Session
          </button>

          <button
            type="button"
            onClick={exportActiveTab}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Active CSV
          </button>
        </div>
      </div>

      {/* Generated Academic Session Report Panel */}
      {showGeneratedReport && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Generated Academic Summary Report ({effectiveSession === 'ALL' ? 'All Sessions' : effectiveSession})
              </h2>
              <p className="text-xs text-slate-500">
                Generated on {new Date().toLocaleString()} · Computed strictly from available simulated records
              </p>
            </div>
            <button
              type="button"
              onClick={exportSessionSummaryCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 whitespace-nowrap self-start"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Summary CSV
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="font-semibold text-slate-900">Case I: ARDS Oximeter Summary</div>
              <div className="text-slate-600">
                Records: <span className="font-mono text-slate-900">{ards.length}</span> · Alerts:{' '}
                <span className="font-mono text-slate-900">{ardsAlertCount}</span>
              </div>
              <div className="text-slate-600">
                SpO2 Mean / Min / Max:{' '}
                <span className="font-mono text-slate-900">
                  {ardsSpo2Stats.mean}% / {ardsSpo2Stats.min}% / {ardsSpo2Stats.max}%
                </span>
              </div>
              <div className="text-slate-600">
                S/F Mean / Min / Max:{' '}
                <span className="font-mono text-blue-700">
                  {ardsSfStats.mean} / {ardsSfStats.min} / {ardsSfStats.max}
                </span>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="font-semibold text-slate-900">Case II: BP Hypotension Summary</div>
              <div className="text-slate-600">
                Records: <span className="font-mono text-slate-900">{bp.length}</span> · Alerts:{' '}
                <span className="font-mono text-slate-900">{bpAlertCount}</span>
              </div>
              <div className="text-slate-600">
                MAP Mean / Min / Max:{' '}
                <span className="font-mono text-blue-700">
                  {bpMapStats.mean} / {bpMapStats.min} / {bpMapStats.max} mmHg
                </span>
              </div>
              <div className="text-slate-600">
                Pulse Pressure Mean:{' '}
                <span className="font-mono text-slate-900">{bpPpStats.mean} mmHg</span>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <div className="font-semibold text-slate-900">Case III: Heat Index Summary</div>
              <div className="text-slate-600">
                Records: <span className="font-mono text-slate-900">{heat.length}</span> · Personal Escalations:{' '}
                <span className="font-mono text-slate-900">{heatEscalatedCount}</span>
              </div>
              <div className="text-slate-600">
                Heat Index Mean / Min / Max:{' '}
                <span className="font-mono text-blue-700">
                  {heatHiStats.mean}°F / {heatHiStats.min}°F / {heatHiStats.max}°F
                </span>
              </div>
              <div className="text-slate-600">
                Mean Edge Pipeline Latency:{' '}
                <span className="font-mono text-slate-900">{avgEdgeLatency} ms</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            {EDUCATIONAL_DISCLAIMER}
          </p>
        </section>
      )}

      {/* Summary Statistics & Quick Export Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Case Study I (ARDS)</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {ards.length}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Mean S/F {ardsSfStats.mean} · SpO2 {ardsSpo2Stats.mean}%
            </div>
          </div>
          <button
            type="button"
            onClick={exportArdsCsv}
            disabled={ards.length === 0}
            className="text-left text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-slate-400"
          >
            Export ARDS CSV →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Case Study II (BP)</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {bp.length}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Mean MAP {bpMapStats.mean} · Min {bpMapStats.min} mmHg
            </div>
          </div>
          <button
            type="button"
            onClick={exportBpCsv}
            disabled={bp.length === 0}
            className="text-left text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-slate-400"
          >
            Export BP Hypotension CSV →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Case Study III (Heat Index)</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {heat.length}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Mean HI {heatHiStats.mean}°F · {heatEscalatedCount} escalated
            </div>
          </div>
          <button
            type="button"
            onClick={exportHeatCsv}
            disabled={heat.length === 0}
            className="text-left text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-slate-400"
          >
            Export Heat Index CSV →
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Alerts &amp; Edge Frames</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
              {alerts.length} / {edge.length}
            </div>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Avg latency {avgEdgeLatency} ms
            </div>
          </div>
          <button
            type="button"
            onClick={exportAlertsCsv}
            disabled={alerts.length === 0}
            className="text-left text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-slate-400"
          >
            Export Alerts CSV →
          </button>
        </div>
      </div>

      {/* Tabbed Unified Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        {activeTab === 'ards' &&
          (ards.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No ARDS oximeter readings match this session filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Session</th>
                    <th className="py-2 pr-3 text-right">SpO2</th>
                    <th className="py-2 pr-3 text-right">PR</th>
                    <th className="py-2 pr-3 text-right">FiO2</th>
                    <th className="py-2 pr-3 text-right">PI / Sig</th>
                    <th className="py-2 pr-3 text-right">Inst S/F</th>
                    <th className="py-2 pr-3 text-right">30-Med S/F</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {[...ards].reverse().slice(0, 40).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                        {r.sessionId}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">{r.spo2}%</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">{r.pulseRate}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">{r.fio2.toFixed(2)}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-600">
                        {r.perfusionIndex}% / {r.signalStrength}%
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">{r.sfRatio}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-blue-700">
                        {r.rollingMedianSf ?? '—'}
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        <StatusText status={r.status} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'bp' &&
          (bp.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No blood pressure readings match this session filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Session</th>
                    <th className="py-2 pr-3 text-right">SBP/DBP</th>
                    <th className="py-2 pr-3 text-right">MAP</th>
                    <th className="py-2 pr-3 text-right">PP / HR</th>
                    <th className="py-2 pr-3 text-right">Slope</th>
                    <th className="py-2 pr-3 text-right">Risk Prob</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {[...bp].reverse().slice(0, 40).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                        {r.sessionId}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {r.sbp}/{r.dbp}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-blue-700">
                        {r.map}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right text-slate-600">
                        {r.pulsePressure} / {r.heartRate} bpm
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {r.features.slope}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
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
          ))}

        {activeTab === 'heat' &&
          (heat.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No body composition or heat index readings match this session filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Session</th>
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3 text-right">Ht / Wt (Loss%)</th>
                    <th className="py-2 pr-3 text-right">H2O / BMI</th>
                    <th className="py-2 pr-3 text-right">Temp / RH</th>
                    <th className="py-2 pr-3 text-right">HI (°F / °C)</th>
                    <th className="py-2">Personal Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {[...heat].reverse().slice(0, 40).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                        {r.sessionId}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-700 whitespace-nowrap">
                        {r.personId}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {r.heightCm}cm / {r.weightKg}kg ({r.weightLossPct}%)
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {r.bodyWaterPct}% / {r.bmi}
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {r.tempC}°C / {r.humidityPct}%
                      </td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right font-semibold text-blue-700">
                        {r.heatIndexF}°F / {r.heatIndexC}°C
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        <StatusText status={r.personalRisk} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'alerts' &&
          (alerts.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No alerts match this session filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Session</th>
                    <th className="py-2 pr-3">Module</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {alerts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                        {a.sessionId}
                      </td>
                      <td className="py-2 pr-3 font-mono font-medium text-slate-700">
                        {a.caseStudy}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <StatusText status={a.statusCode} compact />
                      </td>
                      <td className="py-2 text-slate-700">{a.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'edge' &&
          (edge.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No edge pipeline frames match this session filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Session</th>
                    <th className="py-2 pr-3">Device</th>
                    <th className="py-2 pr-3">Edge Output</th>
                    <th className="py-2 pr-3 text-right">Latency</th>
                    <th className="py-2">Cloud Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {edge.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(e.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2 pr-3 font-mono text-slate-500 whitespace-nowrap">
                        {e.sessionId}
                      </td>
                      <td className="py-2 pr-3 font-mono font-medium text-slate-800">{e.deviceId}</td>
                      <td className="py-2 pr-3 font-mono text-slate-700">{e.analyticsResult}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums text-right">
                        {e.totalLatencyMs.toFixed(2)} ms
                      </td>
                      <td className="py-2 font-mono text-teal-700">{e.cloudStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </div>
  );
}
