import crypto from 'node:crypto';
import type {
  AlertLogEntry,
  ArdsReadingInput,
  ArdsReadingRecord,
  ArdsStatus,
  BpModelPerformance,
  BpReadingInput,
  BpReadingRecord,
  BpStatus,
  BpWindowFeatures,
  DashboardSnapshot,
  EdgePipelineEvent,
  EdgeServerMetrics,
  HeatCurvePoint,
  HeatPersonId,
  HeatReadingInput,
  HeatReadingRecord,
  HeatRiskLevel,
} from '../src/shared/types.ts';
import { pseudonymisePatientId, sha256ShortHash } from './crypto.ts';
import {
  clearDatabaseTables,
  getEncryptedVaultCount,
  getVaultStats,
  listAlerts,
  listEdgeEvents,
  saveAlert,
  saveEdgeEvent,
  storeEncryptedReading,
} from './db.ts';

// ── Deterministic PRNG for Synthetic Logistic Regression Dataset ─────────────
function createSeededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gaussianNoise(rng: () => number, std = 1): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
}

// ── Case Study II: Feature Extraction & Synthetic Logistic Regression ────────

export function extractBpWindowFeatures(mapWindow: number[]): BpWindowFeatures {
  const n = mapWindow.length;
  if (n === 0) {
    return { windowSize: 0, latest: 0, mean: 0, min: 0, spread: 0, slope: 0, recentChange: 0 };
  }
  const latest = mapWindow[n - 1];
  const mean = mapWindow.reduce((acc, v) => acc + v, 0) / n;
  const min = Math.min(...mapWindow);
  const max = Math.max(...mapWindow);
  const spread = max - min;

  // OLS slope across window index 0..n-1
  let slope = 0;
  if (n >= 2) {
    const xMean = (n - 1) / 2;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      const dx = i - xMean;
      num += dx * (mapWindow[i] - mean);
      den += dx * dx;
    }
    slope = den > 0 ? num / den : 0;
  }

  const recentLookback = Math.max(0, n - 3);
  const recentChange = n >= 2 ? latest - mapWindow[recentLookback] : 0;

  return {
    windowSize: n,
    latest: Number(latest.toFixed(2)),
    mean: Number(mean.toFixed(2)),
    min: Number(min.toFixed(2)),
    spread: Number(spread.toFixed(2)),
    slope: Number(slope.toFixed(3)),
    recentChange: Number(recentChange.toFixed(2)),
  };
}

interface TrainedLogisticModel {
  featureMeans: number[];
  featureStds: number[];
  weights: number[]; // [latest, mean, min, spread, slope, recentChange]
  bias: number;
  performance: BpModelPerformance;
}

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}

function featuresToVector(f: BpWindowFeatures): number[] {
  return [f.latest, f.mean, f.min, f.spread, f.slope, f.recentChange];
}

function trainSyntheticHypotensionModel(): TrainedLogisticModel {
  const rng = createSeededRng(23073); // Course code seed for reproducible synthetic dataset
  const sampleCount = 600;
  const X: number[][] = [];
  const y: number[] = [];

  for (let s = 0; s < sampleCount; s++) {
    const isDecliningTrajectory = rng() < 0.36;
    const baseMap = isDecliningTrajectory ? 72 + rng() * 14 : 78 + rng() * 22;
    const driftPerStep = isDecliningTrajectory
      ? -(0.4 + rng() * 1.45)
      : (rng() - 0.48) * 0.45;

    const seq: number[] = [];
    for (let t = 0; t < 10; t++) {
      const val = baseMap + driftPerStep * t + gaussianNoise(rng, 1.8);
      seq.push(Math.max(52, Math.min(130, val)));
    }
    let futureHypotension = 0;
    let prev = seq[9];
    for (let f = 1; f <= 5; f++) {
      prev = prev + driftPerStep * 0.95 + gaussianNoise(rng, 1.9);
      if (prev < 65) {
        futureHypotension = 1;
        break;
      }
    }

    const feats = extractBpWindowFeatures(seq);
    X.push(featuresToVector(feats));
    y.push(futureHypotension);
  }

  const trainCount = Math.floor(sampleCount * 0.8);
  const testCount = sampleCount - trainCount;
  const numFeatures = 6;

  const featureMeans = new Array<number>(numFeatures).fill(0);
  const featureStds = new Array<number>(numFeatures).fill(1);

  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (let i = 0; i < trainCount; i++) sum += X[i][j];
    featureMeans[j] = sum / trainCount;

    let varSum = 0;
    for (let i = 0; i < trainCount; i++) {
      const d = X[i][j] - featureMeans[j];
      varSum += d * d;
    }
    featureStds[j] = Math.sqrt(varSum / trainCount) || 1;
  }

  const XNorm = X.map((row) =>
    row.map((val, j) => (val - featureMeans[j]) / featureStds[j]),
  );

  const weights = new Array<number>(numFeatures).fill(0);
  let bias = 0;
  const lr = 0.15;
  const l2 = 0.01;
  const epochs = 450;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = new Array<number>(numFeatures).fill(0);
    let gradB = 0;

    for (let i = 0; i < trainCount; i++) {
      let z = bias;
      for (let j = 0; j < numFeatures; j++) z += weights[j] * XNorm[i][j];
      const pred = sigmoid(z);
      const err = pred - y[i];
      gradB += err;
      for (let j = 0; j < numFeatures; j++) gradW[j] += err * XNorm[i][j];
    }

    bias -= (lr * gradB) / trainCount;
    for (let j = 0; j < numFeatures; j++) {
      weights[j] -= lr * (gradW[j] / trainCount + l2 * weights[j]);
    }
  }

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const testScores: Array<{ prob: number; label: number }> = [];

  for (let i = trainCount; i < sampleCount; i++) {
    let z = bias;
    for (let j = 0; j < numFeatures; j++) z += weights[j] * XNorm[i][j];
    const prob = sigmoid(z);
    const pred = prob >= 0.5 ? 1 : 0;
    testScores.push({ prob, label: y[i] });
    if (pred === 1 && y[i] === 1) tp++;
    else if (pred === 1 && y[i] === 0) fp++;
    else if (pred === 0 && y[i] === 0) tn++;
    else fn++;
  }

  const posScores = testScores.filter((t) => t.label === 1).map((t) => t.prob);
  const negScores = testScores.filter((t) => t.label === 0).map((t) => t.prob);
  let concordant = 0;
  for (const ps of posScores) {
    for (const ns of negScores) {
      if (ps > ns) concordant += 1;
      else if (ps === ns) concordant += 0.5;
    }
  }
  const rocAuc =
    posScores.length > 0 && negScores.length > 0
      ? concordant / (posScores.length * negScores.length)
      : 0.5;

  const accuracy = (tp + tn) / testCount;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const positiveCount = y.reduce((a, b) => a + b, 0);

  return {
    featureMeans,
    featureStds,
    weights,
    bias,
    performance: {
      datasetDescription:
        'Synthetic 600-trajectory MAP time-series dataset generated deterministically (seed 23073) with 80/20 train-validation split.',
      sampleCount,
      trainCount,
      testCount,
      positiveRatePct: Number(((positiveCount / sampleCount) * 100).toFixed(1)),
      accuracy: Number((accuracy * 100).toFixed(1)),
      precision: Number((precision * 100).toFixed(1)),
      recall: Number((recall * 100).toFixed(1)),
      f1Score: Number((f1Score * 100).toFixed(1)),
      rocAuc: Number(rocAuc.toFixed(3)),
      confusionMatrix: { tp, fp, tn, fn },
      weights: {
        intercept: Number(bias.toFixed(3)),
        latest: Number(weights[0].toFixed(3)),
        mean: Number(weights[1].toFixed(3)),
        min: Number(weights[2].toFixed(3)),
        spread: Number(weights[3].toFixed(3)),
        slope: Number(weights[4].toFixed(3)),
        recentChange: Number(weights[5].toFixed(3)),
      },
      disclaimer:
        'Metrics are computed solely on a synthetic educational dataset and do NOT represent clinical validation or hospital diagnostic accuracy.',
    },
  };
}

const bpModel = trainSyntheticHypotensionModel();

function predictHypotensionProbability(features: BpWindowFeatures): number {
  const vec = featuresToVector(features);
  let z = bpModel.bias;
  for (let j = 0; j < vec.length; j++) {
    const norm = (vec[j] - bpModel.featureMeans[j]) / bpModel.featureStds[j];
    z += bpModel.weights[j] * norm;
  }
  return Number(sigmoid(z).toFixed(4));
}

// ── Case Study III: Official US National Weather Service Heat Index ──────────

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fahrenheitToCelsius(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function computeNwsHeatIndexF(tempF: number, rh: number): number {
  const T = tempF;
  const R = Math.max(0, Math.min(100, rh));

  // Step 1: Steadman simple formula
  let hi = 0.5 * (T + 61.0 + (T - 68.0) * 1.2 + R * 0.094);

  // Step 2: If average with T is >= 80°F, apply full Rothfusz regression
  if ((hi + T) / 2 >= 80) {
    hi =
      -42.379 +
      2.04901523 * T +
      10.14333127 * R -
      0.22475541 * T * R -
      0.00683783 * T * T -
      0.05481717 * R * R +
      0.00122874 * T * T * R +
      0.00085282 * T * R * R -
      0.00000199 * T * T * R * R;

    if (R < 13 && T >= 80 && T <= 112) {
      const adj = ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
      hi -= adj;
    } else if (R > 85 && T >= 80 && T <= 87) {
      const adj = ((R - 85) / 10) * ((87 - T) / 5);
      hi += adj;
    }
  }

  return Number(hi.toFixed(1));
}

const HEAT_LEVEL_ORDER: HeatRiskLevel[] = [
  'NORMAL',
  'CAUTION',
  'EXTREME_CAUTION',
  'DANGER',
  'EXTREME_DANGER',
];

export function classifyHeatIndexF(hiF: number): HeatRiskLevel {
  if (hiF >= 125) return 'EXTREME_DANGER';
  if (hiF >= 103) return 'DANGER';
  if (hiF >= 90) return 'EXTREME_CAUTION';
  if (hiF >= 80) return 'CAUTION';
  return 'NORMAL';
}

export function escalateHeatRisk(level: HeatRiskLevel): HeatRiskLevel {
  const idx = HEAT_LEVEL_ORDER.indexOf(level);
  const nextIdx = Math.min(HEAT_LEVEL_ORDER.length - 1, idx + 1);
  return HEAT_LEVEL_ORDER[nextIdx];
}

export function generateHeatCurveAt32C(): HeatCurvePoint[] {
  const tempF = celsiusToFahrenheit(32); // 89.6°F
  const points: HeatCurvePoint[] = [];
  for (let rh = 10; rh <= 100; rh += 5) {
    const hiF = computeNwsHeatIndexF(tempF, rh);
    const hiC = Number(fahrenheitToCelsius(hiF).toFixed(1));
    points.push({
      humidity: rh,
      heatIndexF: hiF,
      heatIndexC: hiC,
      category: classifyHeatIndexF(hiF),
    });
  }
  return points;
}

// ── In-Memory Rolling Edge State (synced with SQLite vault/alerts/events) ────

function computeMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

const ARDS_WINDOW_SIZE = 30;
const BP_WINDOW_SIZE = 10;
const MAX_HISTORY_PER_CASE = 160;

class EdgeAnalyticsEngine {
  private ardsHistory: ArdsReadingRecord[] = [];
  private ardsGoodSfWindow: number[] = [];
  private ardsAlertThresholdSf = 315;

  private bpHistory: BpReadingRecord[] = [];
  private bpMapWindow: number[] = [];

  private heatHistory: HeatReadingRecord[] = [];
  private heatLatestByPerson: Record<HeatPersonId, HeatReadingRecord | null> = {
    PERSON_A: null,
    PERSON_B: null,
  };

  private activeSessionId = 'SES-DEMO-01';
  private knownSessions: string[] = ['SES-DEMO-01'];
  private liveSessionCounter = 0;
  private demoSessionCounter = 1;

  public cloudSimulationMode: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE' =
    'ONLINE_ENCRYPTED_SYNC';

  private curveAt32C: HeatCurvePoint[] = generateHeatCurveAt32C();

  constructor() {
    // Boot with a clean, synchronized sample demonstration session so no screen is empty on first load
    clearDatabaseTables('ALL');
    this.seedDemoSession('SES-DEMO-01');
  }

  private registerSession(sessionId: string): void {
    if (!this.knownSessions.includes(sessionId)) {
      this.knownSessions.push(sessionId);
    }
  }

  public getActiveSessionId(): string {
    return this.activeSessionId;
  }

  public startNewSession(): string {
    this.liveSessionCounter += 1;
    const nextId = `SES-LIVE-${String(this.liveSessionCounter).padStart(2, '0')}`;
    this.activeSessionId = nextId;
    this.registerSession(nextId);
    // Isolate rolling analytics windows for the new session without deleting prior session history
    this.ardsGoodSfWindow = [];
    this.bpMapWindow = [];
    return nextId;
  }

  public setArdsAlertThreshold(threshold: number): number {
    const clamped = Math.round(Math.max(240, Math.min(360, threshold)));
    this.ardsAlertThresholdSf = clamped;
    return clamped;
  }

  public getArdsAlertThreshold(): number {
    return this.ardsAlertThresholdSf;
  }

  public loadSampleSession(): string {
    this.demoSessionCounter += 1;
    const nextId = `SES-DEMO-${String(this.demoSessionCounter).padStart(2, '0')}`;
    this.seedDemoSession(nextId);
    return nextId;
  }

  public seedDemoSession(sessionId = 'SES-DEMO-01'): void {
    const prevSession = this.activeSessionId;
    this.activeSessionId = sessionId;
    this.registerSession(sessionId);
    // Start the seeded session with clean rolling windows
    this.ardsGoodSfWindow = [];
    this.bpMapWindow = [];

    const rng = createSeededRng(sessionId.length * 997 + this.demoSessionCounter * 31);
    const nowMs = Date.now();

    // 1. Seed 32 ARDS readings (30 valid + 2 POOR_SIGNAL) so rolling median (30/30) is immediately active
    const ardsStepCount = 32;
    for (let i = 0; i < ardsStepCount; i++) {
      const ts = new Date(nowMs - (ardsStepCount - i) * 6000).toISOString();
      const isArtifact = i === 11 || i === 23;
      const progress = i / (ardsStepCount - 1);
      const spo2 = Number(
        Math.max(87.5, Math.min(96.8, 95.8 - progress * 4.6 + gaussianNoise(rng, 0.45))).toFixed(1),
      );
      const fio2 = Number(
        Math.max(0.24, Math.min(0.56, 0.28 + progress * 0.2 + gaussianNoise(rng, 0.01))).toFixed(2),
      );
      const pulseRate = Math.round(
        Math.max(66, Math.min(126, 76 + progress * 24 + gaussianNoise(rng, 2.5))),
      );
      this.processArdsReading(
        {
          patientId: 'PT-ICU-01',
          spo2,
          fio2,
          pulseRate,
          perfusionIndex: isArtifact ? 0.52 : Number((3.4 - progress * 0.8 + rng() * 0.5).toFixed(2)),
          signalStrength: isArtifact ? 28 : Math.round(88 - progress * 8 + rng() * 6),
          source: 'simulation',
        },
        ts,
      );
    }

    // 2. Seed 10 BP readings showing gradual downward MAP trajectory + reflex HR increase
    const bpSteps = [
      { sbp: 122, dbp: 75, hr: 72 },
      { sbp: 119, dbp: 73, hr: 74 },
      { sbp: 116, dbp: 71, hr: 76 },
      { sbp: 113, dbp: 69, hr: 79 },
      { sbp: 109, dbp: 67, hr: 83 },
      { sbp: 106, dbp: 65, hr: 86 },
      { sbp: 103, dbp: 63, hr: 90 },
      { sbp: 100, dbp: 61, hr: 94 },
      { sbp: 97, dbp: 59, hr: 98 },
      { sbp: 95, dbp: 58, hr: 102 },
    ];
    bpSteps.forEach((step, idx) => {
      const ts = new Date(nowMs - (bpSteps.length - idx) * 8000).toISOString();
      this.processBpReading(
        {
          patientId: 'PT-WARD-04',
          sbp: step.sbp,
          dbp: step.dbp,
          heartRate: step.hr,
          source: 'simulation',
        },
        ts,
      );
    });

    // 3. Seed 6 Heat Index readings (3 shared-room pairs for Person A vs Person B)
    const heatPairs = [
      { tempC: 30.8, rh: 58, wtA: 69.7, waterA: 58.1, wtB: 92.6, waterB: 50.2 },
      { tempC: 31.6, rh: 63, wtA: 69.5, waterA: 57.8, wtB: 92.0, waterB: 49.4 },
      { tempC: 32.4, rh: 68, wtA: 69.4, waterA: 57.5, wtB: 91.5, waterB: 48.6 },
    ];
    heatPairs.forEach((p, idx) => {
      const tsA = new Date(nowMs - (heatPairs.length - idx) * 14000 - 2000).toISOString();
      const tsB = new Date(nowMs - (heatPairs.length - idx) * 14000).toISOString();
      this.processHeatReading(
        {
          personId: 'PERSON_A',
          heightCm: 175,
          weightKg: p.wtA,
          baselineWeightKg: 70.0,
          bodyWaterPct: p.waterA,
          tempC: p.tempC,
          humidityPct: p.rh,
          source: 'simulation',
        },
        tsA,
      );
      this.processHeatReading(
        {
          personId: 'PERSON_B',
          heightCm: 173,
          weightKg: p.wtB,
          baselineWeightKg: 94.0,
          bodyWaterPct: p.waterB,
          tempC: p.tempC,
          humidityPct: p.rh,
          source: 'simulation',
        },
        tsB,
      );
    });

    // Keep newly seeded session active unless we specifically want to restore
    if (!prevSession) {
      this.activeSessionId = sessionId;
    }
  }

  public processArdsReading(input: ArdsReadingInput, timestampOverride?: string): ArdsReadingRecord {
    const t0 = performance.now();
    const id = `ARDS-${crypto.randomUUID().slice(0, 8)}`;
    const sessionId = this.activeSessionId;
    const timestamp = timestampOverride ?? new Date().toISOString();
    const rawPatientId = input.patientId?.trim() || 'PT-ICU-01';
    const pseudonymId = pseudonymisePatientId(rawPatientId);

    // Stage 1: Edge preprocessing & signal quality check
    const spo2 = Number(input.spo2.toFixed(1));
    const fio2 = Number(input.fio2.toFixed(2));
    const pulseRate = Math.round(input.pulseRate ?? 82);
    const perfusionIndex = Number(input.perfusionIndex.toFixed(2));
    const signalStrength = Math.round(input.signalStrength);
    const poorSignal = perfusionIndex < 1.0 || signalStrength < 40;
    const sfRatio = Number((spo2 / fio2).toFixed(1));
    const tPreprocess = performance.now();

    // Stage 2: Edge rolling median & ARDS S/F screening
    let evaluated = false;
    let status: ArdsStatus = 'WARMING_UP';
    let alertTriggered = false;

    if (poorSignal) {
      status = 'POOR_SIGNAL';
    } else if (spo2 > 97) {
      status = 'SPO2_CEILING';
    } else {
      evaluated = true;
      this.ardsGoodSfWindow.push(sfRatio);
      if (this.ardsGoodSfWindow.length > ARDS_WINDOW_SIZE) {
        this.ardsGoodSfWindow.shift();
      }
    }

    const rollingCount = this.ardsGoodSfWindow.length;
    const rollingMedianSf =
      rollingCount > 0 ? Number(computeMedian(this.ardsGoodSfWindow).toFixed(1)) : null;

    if (!poorSignal && spo2 <= 97) {
      if (rollingCount < ARDS_WINDOW_SIZE) {
        status = 'WARMING_UP';
      } else if (rollingMedianSf !== null) {
        if (rollingMedianSf <= 148) {
          status = 'SEVERE_RANGE';
          alertTriggered = true;
        } else if (rollingMedianSf <= 235) {
          status = 'MODERATE_RANGE';
          alertTriggered = true;
        } else if (rollingMedianSf <= this.ardsAlertThresholdSf) {
          status = 'MILD_RANGE';
          alertTriggered = true;
        } else {
          status = 'NORMAL';
        }
      }
    }

    const tAnalytics = performance.now();
    const preprocessMs = Number(Math.max(0.08, tPreprocess - t0).toFixed(2));
    const analyticsMs = Number(Math.max(0.12, tAnalytics - tPreprocess).toFixed(2));
    const totalLatencyMs = Number((preprocessMs + analyticsMs).toFixed(2));

    const record: ArdsReadingRecord = {
      id,
      sessionId,
      timestamp,
      pseudonymId,
      spo2,
      fio2,
      pulseRate,
      perfusionIndex,
      signalStrength,
      sfRatio,
      signalQuality: poorSignal ? 'POOR_SIGNAL' : 'GOOD',
      evaluated,
      rollingCount,
      rollingMedianSf,
      status,
      alertTriggered,
      source: input.source ?? 'manual',
      latencyMs: totalLatencyMs,
    };

    this.ardsHistory.push(record);
    if (this.ardsHistory.length > MAX_HISTORY_PER_CASE) {
      this.ardsHistory.shift();
    }

    const rawJson = JSON.stringify(record);
    const { ciphertextBytes } = storeEncryptedReading({
      id,
      sessionId,
      timestamp,
      pseudonymId,
      caseStudy: 'ARDS',
      payload: {
        sessionId,
        pseudonymId,
        spo2,
        fio2,
        pulseRate,
        sfRatio,
        rollingMedianSf,
        status,
        signalQuality: record.signalQuality,
      },
      summaryLabel: `SpO2 ${spo2}% · PR ${pulseRate} bpm · FiO2 ${fio2} · S/F ${sfRatio} (${status})`,
    });

    if (alertTriggered && rollingMedianSf !== null) {
      const severity =
        status === 'SEVERE_RANGE'
          ? 'critical'
          : status === 'MODERATE_RANGE'
            ? 'danger'
            : 'warning';
      const alertEntry: AlertLogEntry = {
        id: `ALT-${crypto.randomUUID().slice(0, 8)}`,
        sessionId,
        timestamp,
        caseStudy: 'ARDS',
        pseudonymId,
        severity,
        statusCode: status,
        message: `Rolling 30-reading median S/F ratio (${rollingMedianSf}) breached ≤ ${this.ardsAlertThresholdSf} educational screening threshold.`,
        metricSummary: `Median S/F: ${rollingMedianSf} · SpO2: ${spo2}% · PR: ${pulseRate} bpm · FiO2: ${fio2}`,
      };
      saveAlert(alertEntry);
    }

    const edgeEvent: EdgePipelineEvent = {
      id: `EDG-${crypto.randomUUID().slice(0, 8)}`,
      sessionId,
      timestamp,
      deviceId: 'OXI-EDGE-01',
      caseStudy: 'ARDS',
      pseudonymId,
      rawPreview: `SpO2=${spo2}%, PR=${pulseRate}bpm, FiO2=${fio2}, PI=${perfusionIndex}%, Sig=${signalStrength}%`,
      preprocessSummary: poorSignal
        ? 'Filtered: POOR_SIGNAL rejected from rolling window'
        : spo2 > 97
          ? 'SpO2 > 97% ceiling — excluded from S/F evaluation'
          : `Valid sample -> Window ${rollingCount}/${ARDS_WINDOW_SIZE}`,
      analyticsResult:
        rollingMedianSf !== null && rollingCount >= ARDS_WINDOW_SIZE
          ? `${status} (Median S/F ${rollingMedianSf})`
          : `${status} (Inst S/F ${sfRatio})`,
      localAlert: alertTriggered,
      preprocessMs,
      analyticsMs,
      totalLatencyMs,
      rawBytes: Buffer.byteLength(rawJson, 'utf8'),
      encryptedSummaryBytes: ciphertextBytes,
      cloudSummaryHash: sha256ShortHash(`${id}:${pseudonymId}:${status}:${rollingMedianSf ?? sfRatio}`),
      cloudStatus:
        this.cloudSimulationMode === 'ONLINE_ENCRYPTED_SYNC'
          ? 'SYNCED_ENCRYPTED_SUMMARY'
          : 'QUEUED_SIMULATED',
    };
    saveEdgeEvent(edgeEvent);

    return record;
  }

  public processBpReading(input: BpReadingInput, timestampOverride?: string): BpReadingRecord {
    const t0 = performance.now();
    const id = `BP-${crypto.randomUUID().slice(0, 8)}`;
    const sessionId = this.activeSessionId;
    const timestamp = timestampOverride ?? new Date().toISOString();
    const rawPatientId = input.patientId?.trim() || 'PT-WARD-04';
    const pseudonymId = pseudonymisePatientId(rawPatientId);

    // Stage 1: Preprocessing, MAP, Pulse Pressure, and Shock Index calculation
    const sbp = Number(input.sbp.toFixed(1));
    const dbp = Number(input.dbp.toFixed(1));
    const heartRate = Math.round(input.heartRate ?? 78);
    const map = Number(((sbp + 2 * dbp) / 3).toFixed(1));
    const pulsePressure = Number((sbp - dbp).toFixed(1));
    const shockIndex = Number((heartRate / Math.max(1, sbp)).toFixed(2));

    this.bpMapWindow.push(map);
    if (this.bpMapWindow.length > BP_WINDOW_SIZE) {
      this.bpMapWindow.shift();
    }
    const features = extractBpWindowFeatures(this.bpMapWindow);
    const tPreprocess = performance.now();

    // Stage 2: Edge logistic regression prediction
    const riskProbability = predictHypotensionProbability(features);
    let status: BpStatus = 'STABLE';
    let alertTriggered = false;

    if (map < 65) {
      status = 'HYPOTENSION_NOW';
      alertTriggered = true;
    } else if (features.windowSize < 3) {
      status = 'WARMING_UP';
    } else if (riskProbability >= 0.5) {
      status = 'RISK_NEXT_5_MIN';
      alertTriggered = true;
    } else {
      status = 'STABLE';
    }

    const tAnalytics = performance.now();
    const preprocessMs = Number(Math.max(0.08, tPreprocess - t0).toFixed(2));
    const analyticsMs = Number(Math.max(0.14, tAnalytics - tPreprocess).toFixed(2));
    const totalLatencyMs = Number((preprocessMs + analyticsMs).toFixed(2));

    const record: BpReadingRecord = {
      id,
      sessionId,
      timestamp,
      pseudonymId,
      sbp,
      dbp,
      map,
      heartRate,
      pulsePressure,
      shockIndex,
      features,
      riskProbability,
      status,
      alertTriggered,
      source: input.source ?? 'manual',
      latencyMs: totalLatencyMs,
    };

    this.bpHistory.push(record);
    if (this.bpHistory.length > MAX_HISTORY_PER_CASE) {
      this.bpHistory.shift();
    }

    const rawJson = JSON.stringify(record);
    const { ciphertextBytes } = storeEncryptedReading({
      id,
      sessionId,
      timestamp,
      pseudonymId,
      caseStudy: 'BP',
      payload: {
        sessionId,
        pseudonymId,
        sbp,
        dbp,
        map,
        heartRate,
        pulsePressure,
        shockIndex,
        riskProbability,
        status,
        slope: features.slope,
      },
      summaryLabel: `BP ${sbp}/${dbp} · MAP ${map} · PP ${pulsePressure} · HR ${heartRate} bpm (${status})`,
    });

    if (alertTriggered) {
      const alertEntry: AlertLogEntry = {
        id: `ALT-${crypto.randomUUID().slice(0, 8)}`,
        sessionId,
        timestamp,
        caseStudy: 'BP',
        pseudonymId,
        severity: status === 'HYPOTENSION_NOW' ? 'critical' : 'warning',
        statusCode: status,
        message:
          status === 'HYPOTENSION_NOW'
            ? `Immediate hypotension threshold breached: MAP ${map} mmHg (< 65 mmHg), Pulse Pressure ${pulsePressure} mmHg.`
            : `Elevated 5-minute hypotension risk (${(riskProbability * 100).toFixed(1)}%) with MAP slope ${features.slope} mmHg/step.`,
        metricSummary: `SBP/DBP: ${sbp}/${dbp} · MAP: ${map} · PP: ${pulsePressure} · HR: ${heartRate} bpm`,
      };
      saveAlert(alertEntry);
    }

    const edgeEvent: EdgePipelineEvent = {
      id: `EDG-${crypto.randomUUID().slice(0, 8)}`,
      sessionId,
      timestamp,
      deviceId: 'NIBP-EDGE-02',
      caseStudy: 'BP',
      pseudonymId,
      rawPreview: `SBP=${sbp}, DBP=${dbp}, HR=${heartRate}bpm -> MAP=${map}, PP=${pulsePressure}`,
      preprocessSummary: `Window ${features.windowSize}/${BP_WINDOW_SIZE} · Mean ${features.mean} · Slope ${features.slope}`,
      analyticsResult: `${status} (P=${(riskProbability * 100).toFixed(1)}%)`,
      localAlert: alertTriggered,
      preprocessMs,
      analyticsMs,
      totalLatencyMs,
      rawBytes: Buffer.byteLength(rawJson, 'utf8'),
      encryptedSummaryBytes: ciphertextBytes,
      cloudSummaryHash: sha256ShortHash(`${id}:${pseudonymId}:${status}:${map}`),
      cloudStatus:
        this.cloudSimulationMode === 'ONLINE_ENCRYPTED_SYNC'
          ? 'SYNCED_ENCRYPTED_SUMMARY'
          : 'QUEUED_SIMULATED',
    };
    saveEdgeEvent(edgeEvent);

    return record;
  }

  public processHeatReading(input: HeatReadingInput, timestampOverride?: string): HeatReadingRecord {
    const t0 = performance.now();
    const id = `HEAT-${crypto.randomUUID().slice(0, 8)}`;
    const sessionId = this.activeSessionId;
    const timestamp = timestampOverride ?? new Date().toISOString();
    const pseudonymId = pseudonymisePatientId(
      input.personId === 'PERSON_A' ? 'SUBJ-ALPHA' : 'SUBJ-BETA',
    );

    const weightKg = Number(input.weightKg.toFixed(2));
    const baselineWeightKg = Number(input.baselineWeightKg.toFixed(2));
    const heightCm = Number(
      (
        input.heightCm ??
        (input.bmi && input.bmi > 0
          ? Math.round(Math.sqrt(weightKg / input.bmi) * 100)
          : input.personId === 'PERSON_A'
            ? 175
            : 173)
      ).toFixed(1),
    );
    const heightM = heightCm / 100;
    const bmi = Number(
      (input.heightCm !== undefined ? weightKg / (heightM * heightM) : input.bmi ?? 23).toFixed(1),
    );
    const weightLossPct = Number(
      (((baselineWeightKg - weightKg) / Math.max(1, baselineWeightKg)) * 100).toFixed(2),
    );
    const bodyWaterPct = Number(input.bodyWaterPct.toFixed(1));
    const tempC = Number(input.tempC.toFixed(1));
    const tempF = Number(celsiusToFahrenheit(tempC).toFixed(1));
    const humidityPct = Number(input.humidityPct.toFixed(1));
    const tPreprocess = performance.now();

    // NWS Heat Index & Personal Vulnerability Escalation
    const heatIndexF = computeNwsHeatIndexF(tempF, humidityPct);
    const heatIndexC = Number(fahrenheitToCelsius(heatIndexF).toFixed(1));
    const baseRisk = classifyHeatIndexF(heatIndexF);

    const escalationReasons: string[] = [];
    if (weightLossPct >= 2.0) {
      escalationReasons.push(`Weight loss ${weightLossPct}% (≥ 2%)`);
    }
    if (bodyWaterPct < 50.0) {
      escalationReasons.push(`Body water ${bodyWaterPct}% (< 50%)`);
    }
    if (bmi >= 30.0) {
      escalationReasons.push(`BMI ${bmi} (≥ 30)`);
    }

    const escalated = escalationReasons.length > 0;
    const personalRisk = escalated ? escalateHeatRisk(baseRisk) : baseRisk;
    const alertTriggered = personalRisk !== 'NORMAL';

    const tAnalytics = performance.now();
    const preprocessMs = Number(Math.max(0.07, tPreprocess - t0).toFixed(2));
    const analyticsMs = Number(Math.max(0.11, tAnalytics - tPreprocess).toFixed(2));
    const totalLatencyMs = Number((preprocessMs + analyticsMs).toFixed(2));

    const record: HeatReadingRecord = {
      id,
      sessionId,
      timestamp,
      personId: input.personId,
      pseudonymId,
      heightCm,
      weightKg,
      baselineWeightKg,
      weightLossPct,
      bodyWaterPct,
      bmi,
      tempC,
      tempF,
      humidityPct,
      heatIndexF,
      heatIndexC,
      baseRisk,
      personalRisk,
      escalated,
      escalationReasons,
      alertTriggered,
      source: input.source ?? 'manual',
      latencyMs: totalLatencyMs,
    };

    this.heatHistory.push(record);
    if (this.heatHistory.length > MAX_HISTORY_PER_CASE) {
      this.heatHistory.shift();
    }
    this.heatLatestByPerson[input.personId] = record;

    const rawJson = JSON.stringify(record);
    const { ciphertextBytes } = storeEncryptedReading({
      id,
      sessionId,
      timestamp,
      pseudonymId,
      caseStudy: 'HEAT',
      payload: {
        sessionId,
        personId: input.personId,
        pseudonymId,
        heightCm,
        weightKg,
        weightLossPct,
        bodyWaterPct,
        bmi,
        tempC,
        humidityPct,
        heatIndexF,
        heatIndexC,
        baseRisk,
        personalRisk,
      },
      summaryLabel: `${input.personId} · BMI ${bmi} · HI ${heatIndexF}°F (${heatIndexC}°C) · ${personalRisk}`,
    });

    if (
      personalRisk === 'DANGER' ||
      personalRisk === 'EXTREME_DANGER' ||
      personalRisk === 'EXTREME_CAUTION'
    ) {
      const severity =
        personalRisk === 'EXTREME_DANGER'
          ? 'critical'
          : personalRisk === 'DANGER'
            ? 'danger'
            : 'warning';
      const alertEntry: AlertLogEntry = {
        id: `ALT-${crypto.randomUUID().slice(0, 8)}`,
        sessionId,
        timestamp,
        caseStudy: 'HEAT',
        pseudonymId,
        severity,
        statusCode: personalRisk,
        message: escalated
          ? `${input.personId} escalated from ${baseRisk} to ${personalRisk} (${escalationReasons.join('; ')}).`
          : `${input.personId} reached ${personalRisk} heat stress at HI ${heatIndexF}°F (${heatIndexC}°C).`,
        metricSummary: `HI: ${heatIndexF}°F / ${heatIndexC}°C · BMI: ${bmi} · Temp: ${tempC}°C · RH: ${humidityPct}%`,
      };
      saveAlert(alertEntry);
    }

    const edgeEvent: EdgePipelineEvent = {
      id: `EDG-${crypto.randomUUID().slice(0, 8)}`,
      sessionId,
      timestamp,
      deviceId: input.personId === 'PERSON_A' ? 'BIA-SCALE-A' : 'BIA-SCALE-B',
      caseStudy: 'HEAT',
      pseudonymId,
      rawPreview: `T=${tempC}°C, RH=${humidityPct}%, Ht=${heightCm}cm, Wt=${weightKg}kg, H2O=${bodyWaterPct}%, BMI=${bmi}`,
      preprocessSummary: `T=${tempF}°F · BMI=${bmi} · Wt Loss=${weightLossPct}% · Escalation=${escalated ? 'YES' : 'NO'}`,
      analyticsResult: `HI ${heatIndexF}°F (${heatIndexC}°C) -> ${personalRisk}`,
      localAlert: alertTriggered,
      preprocessMs,
      analyticsMs,
      totalLatencyMs,
      rawBytes: Buffer.byteLength(rawJson, 'utf8'),
      encryptedSummaryBytes: ciphertextBytes,
      cloudSummaryHash: sha256ShortHash(`${id}:${pseudonymId}:${personalRisk}:${heatIndexF}`),
      cloudStatus:
        this.cloudSimulationMode === 'ONLINE_ENCRYPTED_SYNC'
          ? 'SYNCED_ENCRYPTED_SUMMARY'
          : 'QUEUED_SIMULATED',
    };
    saveEdgeEvent(edgeEvent);

    return record;
  }

  public getSnapshot(serverMetrics?: EdgeServerMetrics): DashboardSnapshot {
    return {
      activeSessionId: this.activeSessionId,
      sessions: [...this.knownSessions],
      ards: {
        readings: this.ardsHistory,
        goodWindowCount: this.ardsGoodSfWindow.length,
        windowTarget: ARDS_WINDOW_SIZE,
        alertThresholdSf: this.ardsAlertThresholdSf,
        latest: this.ardsHistory.length > 0 ? this.ardsHistory[this.ardsHistory.length - 1] : null,
      },
      bp: {
        readings: this.bpHistory,
        windowCount: this.bpMapWindow.length,
        windowTarget: BP_WINDOW_SIZE,
        latest: this.bpHistory.length > 0 ? this.bpHistory[this.bpHistory.length - 1] : null,
        modelPerformance: bpModel.performance,
      },
      heat: {
        readings: this.heatHistory,
        latestByPerson: this.heatLatestByPerson,
        curveAt32C: this.curveAt32C,
      },
      alerts: listAlerts(80),
      edgeEvents: listEdgeEvents(60),
      vaultCount: getEncryptedVaultCount(),
      vaultStats: getVaultStats(),
      cloudSimulationMode: this.cloudSimulationMode,
      serverMetrics,
    };
  }

  public reset(scope: 'ALL' | 'ARDS' | 'BP' | 'HEAT' = 'ALL'): void {
    if (scope === 'ALL' || scope === 'ARDS') {
      this.ardsHistory = [];
      this.ardsGoodSfWindow = [];
    }
    if (scope === 'ALL' || scope === 'BP') {
      this.bpHistory = [];
      this.bpMapWindow = [];
    }
    if (scope === 'ALL' || scope === 'HEAT') {
      this.heatHistory = [];
      this.heatLatestByPerson = { PERSON_A: null, PERSON_B: null };
    }
    if (scope === 'ALL') {
      this.knownSessions = [this.activeSessionId];
    }
    clearDatabaseTables(scope);
  }
}

export const analyticsEngine = new EdgeAnalyticsEngine();
