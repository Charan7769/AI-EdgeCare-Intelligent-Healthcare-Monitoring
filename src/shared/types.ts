export type NavSection =
  | 'overview'
  | 'ards'
  | 'bp'
  | 'heat'
  | 'security'
  | 'edge'
  | 'reports'
  | 'academic';

export const EDUCATIONAL_DISCLAIMER =
  'AI EdgeCare is an academic educational simulation developed to demonstrate healthcare monitoring, edge computing, and data security concepts. All patient readings and predictions are simulated or experimental. This system is not clinically validated and must not be used for medical diagnosis, treatment, or emergency decision-making.';

export type AlertSeverity = 'info' | 'warning' | 'danger' | 'critical';

export type ArdsStatus =
  | 'WARMING_UP'
  | 'POOR_SIGNAL'
  | 'SPO2_CEILING'
  | 'NORMAL'
  | 'MILD_RANGE'
  | 'MODERATE_RANGE'
  | 'SEVERE_RANGE';

export interface ArdsReadingInput {
  patientId?: string;
  spo2: number; // % (40-100)
  fio2: number; // fraction (0.21-1.0)
  pulseRate?: number; // bpm (35-220)
  perfusionIndex: number; // % (0.05-25.0)
  signalStrength: number; // 0-100
  source?: 'simulation' | 'manual';
}

export interface ArdsReadingRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  pseudonymId: string;
  spo2: number;
  fio2: number;
  pulseRate: number;
  perfusionIndex: number;
  signalStrength: number;
  sfRatio: number;
  signalQuality: 'GOOD' | 'POOR_SIGNAL';
  evaluated: boolean;
  rollingCount: number;
  rollingMedianSf: number | null;
  status: ArdsStatus;
  alertTriggered: boolean;
  source: 'simulation' | 'manual';
  latencyMs: number;
}

export type BpStatus = 'WARMING_UP' | 'STABLE' | 'RISK_NEXT_5_MIN' | 'HYPOTENSION_NOW';

export interface BpReadingInput {
  patientId?: string;
  sbp: number; // mmHg
  dbp: number; // mmHg
  heartRate?: number; // bpm (35-220)
  source?: 'simulation' | 'manual';
}

export interface BpWindowFeatures {
  windowSize: number;
  latest: number;
  mean: number;
  min: number;
  spread: number;
  slope: number;
  recentChange: number;
}

export interface BpModelPerformance {
  datasetDescription: string;
  sampleCount: number;
  trainCount: number;
  testCount: number;
  positiveRatePct: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
  };
  weights: {
    intercept: number;
    latest: number;
    mean: number;
    min: number;
    spread: number;
    slope: number;
    recentChange: number;
  };
  disclaimer: string;
}

export interface BpReadingRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  pseudonymId: string;
  sbp: number;
  dbp: number;
  map: number;
  heartRate: number;
  pulsePressure: number;
  shockIndex: number;
  features: BpWindowFeatures;
  riskProbability: number;
  status: BpStatus;
  alertTriggered: boolean;
  source: 'simulation' | 'manual';
  latencyMs: number;
}

export type HeatRiskLevel =
  | 'NORMAL'
  | 'CAUTION'
  | 'EXTREME_CAUTION'
  | 'DANGER'
  | 'EXTREME_DANGER';

export type HeatPersonId = 'PERSON_A' | 'PERSON_B';

export interface HeatReadingInput {
  personId: HeatPersonId;
  heightCm?: number; // cm (100-230)
  weightKg: number;
  baselineWeightKg: number;
  bodyWaterPct: number;
  bmi?: number; // optional when heightCm is provided; computed automatically from height & weight
  tempC: number;
  humidityPct: number;
  source?: 'simulation' | 'manual';
}

export interface HeatReadingRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  personId: HeatPersonId;
  pseudonymId: string;
  heightCm: number;
  weightKg: number;
  baselineWeightKg: number;
  weightLossPct: number;
  bodyWaterPct: number;
  bmi: number;
  tempC: number;
  tempF: number;
  humidityPct: number;
  heatIndexF: number;
  heatIndexC: number;
  baseRisk: HeatRiskLevel;
  personalRisk: HeatRiskLevel;
  escalated: boolean;
  escalationReasons: string[];
  alertTriggered: boolean;
  source: 'simulation' | 'manual';
  latencyMs: number;
}

export interface HeatCurvePoint {
  humidity: number;
  heatIndexF: number;
  heatIndexC: number;
  category: HeatRiskLevel;
}

export interface AlertLogEntry {
  id: string;
  sessionId: string;
  timestamp: string;
  caseStudy: 'ARDS' | 'BP' | 'HEAT';
  pseudonymId: string;
  severity: AlertSeverity;
  statusCode: string;
  message: string;
  metricSummary: string;
}

export interface EncryptedVaultRecord {
  id: string;
  sessionId: string;
  timestamp: string;
  pseudonymId: string;
  caseStudy: 'ARDS' | 'BP' | 'HEAT';
  algorithm: 'AES-256-GCM';
  ivHex: string;
  authTagHex: string;
  ciphertextPreview: string;
  ciphertextBytes: number;
  tampered: boolean;
  verificationStatus: 'UNVERIFIED' | 'VERIFIED' | 'TAMPER_DETECTED';
  summaryLabel: string;
}

export interface VaultStats {
  total: number;
  verified: number;
  tampered: number;
  unverified: number;
}

export interface EdgePipelineEvent {
  id: string;
  sessionId: string;
  timestamp: string;
  deviceId: string;
  caseStudy: 'ARDS' | 'BP' | 'HEAT';
  pseudonymId: string;
  rawPreview: string;
  preprocessSummary: string;
  analyticsResult: string;
  localAlert: boolean;
  preprocessMs: number;
  analyticsMs: number;
  totalLatencyMs: number;
  rawBytes: number;
  encryptedSummaryBytes: number;
  cloudSummaryHash: string;
  cloudStatus: 'QUEUED_SIMULATED' | 'SYNCED_ENCRYPTED_SUMMARY';
}

export interface ApiActivityEntry {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
}

export interface EdgeServerMetrics {
  measured: {
    serverStatus: 'HEALTHY' | 'DEGRADED';
    processCpuPct: number;
    heapUsedMb: number;
    heapTotalMb: number;
    rssMb: number;
    uptimeSec: number;
    totalApiRequests: number;
    avgApiLatencyMs: number;
    nodeVersion: string;
    recentApiActivity: ApiActivityEntry[];
  };
  simulated: {
    edgeGatewayCpuPct: number;
    edgeGatewayMemPct: number;
    cloudLinkStatus: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE';
    processingState: 'ACTIVE_STREAMING' | 'IDLE_READY';
  };
}

export interface PaillierEncryptedItem {
  label: string;
  pseudonymId: string;
  plaintextValue: number;
  scaledInt: number;
  ciphertextPreview: string;
}

export interface PaillierAggregationResult {
  keyBits: number;
  publicKeyNPreview: string;
  publicKeyGPreview: string;
  privateKeyLocation: 'SERVER_MEMORY_ONLY_NEVER_EXPOSED';
  scaleFactor: number;
  metricName: string;
  items: PaillierEncryptedItem[];
  encryptedProductPreview: string;
  decryptedSum: number;
  decryptedMean: number;
  plaintextSum: number;
  plaintextMean: number;
  exactMatch: boolean;
  computeLatencyMs: number;
}

export interface DashboardSnapshot {
  activeSessionId: string;
  sessions: string[];
  ards: {
    readings: ArdsReadingRecord[];
    goodWindowCount: number;
    windowTarget: number;
    alertThresholdSf: number;
    latest: ArdsReadingRecord | null;
  };
  bp: {
    readings: BpReadingRecord[];
    windowCount: number;
    windowTarget: number;
    latest: BpReadingRecord | null;
    modelPerformance: BpModelPerformance;
  };
  heat: {
    readings: HeatReadingRecord[];
    latestByPerson: Record<HeatPersonId, HeatReadingRecord | null>;
    curveAt32C: HeatCurvePoint[];
  };
  alerts: AlertLogEntry[];
  edgeEvents: EdgePipelineEvent[];
  vaultCount: number;
  vaultStats: VaultStats;
  cloudSimulationMode: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE';
  serverMetrics?: EdgeServerMetrics;
}
