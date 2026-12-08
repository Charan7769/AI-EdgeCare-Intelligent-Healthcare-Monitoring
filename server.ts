import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyticsEngine } from './server/analytics.ts';
import { pseudonymisePatientId, runPaillierAggregationDemo } from './server/crypto.ts';
import {
  listEncryptedReadings,
  restoreEncryptedReading,
  tamperEncryptedReading,
  verifyEncryptedReading,
} from './server/db.ts';
import type { ApiActivityEntry, EdgeServerMetrics } from './src/shared/types.ts';
import {
  validateArdsInput,
  validateBpInput,
  validateHeatInput,
} from './src/shared/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function isFiniteInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

// ── Measured Node.js Process Telemetry + Simulated Edge Gateway Load ─────────
let totalApiRequests = 0;
let totalApiDurationMs = 0;
let lastRequestTimestampMs = Date.now();
const recentApiActivity: ApiActivityEntry[] = [];
const MAX_API_ACTIVITY = 25;

let prevCpuUsage = process.cpuUsage();
let prevHrTimeNs = process.hrtime.bigint();
let lastMeasuredCpuPct = 0.4;

function sampleProcessCpuPct(): number {
  const nowNs = process.hrtime.bigint();
  const elapsedUs = Number(nowNs - prevHrTimeNs) / 1000;
  if (elapsedUs >= 200_000) {
    const diff = process.cpuUsage(prevCpuUsage);
    const totalCpuUs = diff.user + diff.system;
    lastMeasuredCpuPct = Number(
      Math.max(0.1, Math.min(100, (totalCpuUs / elapsedUs) * 100)).toFixed(1),
    );
    prevCpuUsage = process.cpuUsage();
    prevHrTimeNs = nowNs;
  }
  return lastMeasuredCpuPct;
}

function getEdgeServerMetrics(): EdgeServerMetrics {
  const mem = process.memoryUsage();
  const processCpuPct = sampleProcessCpuPct();
  const heapUsedMb = Number((mem.heapUsed / (1024 * 1024)).toFixed(1));
  const heapTotalMb = Number((mem.heapTotal / (1024 * 1024)).toFixed(1));
  const rssMb = Number((mem.rss / (1024 * 1024)).toFixed(1));
  const avgApiLatencyMs =
    totalApiRequests > 0 ? Number((totalApiDurationMs / totalApiRequests).toFixed(2)) : 0;

  const activeRecently = Date.now() - lastRequestTimestampMs < 6000;
  // Clearly labeled simulated edge-gateway resource estimates for academic demonstration
  const simulatedGatewayCpuPct = Number(
    Math.min(68, (activeRecently ? 14.5 : 4.2) + processCpuPct * 0.65).toFixed(1),
  );
  const simulatedGatewayMemPct = Number(
    Math.min(82, 24 + (heapUsedMb / Math.max(64, heapTotalMb)) * 18).toFixed(1),
  );

  return {
    measured: {
      serverStatus: heapUsedMb < 768 ? 'HEALTHY' : 'DEGRADED',
      processCpuPct,
      heapUsedMb,
      heapTotalMb,
      rssMb,
      uptimeSec: Math.floor(process.uptime()),
      totalApiRequests,
      avgApiLatencyMs,
      nodeVersion: process.version,
      recentApiActivity: [...recentApiActivity],
    },
    simulated: {
      edgeGatewayCpuPct: simulatedGatewayCpuPct,
      edgeGatewayMemPct: simulatedGatewayMemPct,
      cloudLinkStatus: analyticsEngine.cloudSimulationMode,
      processingState: activeRecently ? 'ACTIVE_STREAMING' : 'IDLE_READY',
    },
  };
}

function getSnapshotWithMetrics() {
  return analyticsEngine.getSnapshot(getEdgeServerMetrics());
}

function createApiRouter() {
  const router = express.Router();

  // Lightweight API telemetry middleware (metadata only; never logs payloads or secrets)
  router.use((req, res, next) => {
    const start = performance.now();
    res.on('finish', () => {
      const durationMs = Number(Math.max(0.05, performance.now() - start).toFixed(2));
      totalApiRequests += 1;
      totalApiDurationMs += durationMs;
      lastRequestTimestampMs = Date.now();
      recentApiActivity.unshift({
        id: `REQ-${crypto.randomUUID().slice(0, 6)}`,
        timestamp: new Date().toISOString(),
        method: req.method,
        path: `/api${req.path}`,
        statusCode: res.statusCode,
        durationMs,
      });
      if (recentApiActivity.length > MAX_API_ACTIVITY) {
        recentApiActivity.pop();
      }
    });
    next();
  });

  router.get('/state', (_req, res) => {
    res.json(getSnapshotWithMetrics());
  });

  router.get('/edge/metrics', (_req, res) => {
    res.json(getEdgeServerMetrics());
  });

  // ── Session & Demo Sample Seeding ─────────────────────────────────────────
  router.post('/session/new', (_req, res) => {
    const sessionId = analyticsEngine.startNewSession();
    res.status(201).json({ sessionId, snapshot: getSnapshotWithMetrics() });
  });

  router.post('/demo/seed', (_req, res) => {
    const sessionId = analyticsEngine.loadSampleSession();
    res.status(201).json({ sessionId, snapshot: getSnapshotWithMetrics() });
  });

  // ── Case Study I: ARDS Pulse Oximeter ─────────────────────────────────────
  router.post('/ards/reading', (req, res) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validation = validateArdsInput(body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.message, fieldErrors: validation.fieldErrors });
      return;
    }

    const record = analyticsEngine.processArdsReading(validation.value);
    res.status(201).json({ record, snapshot: getSnapshotWithMetrics() });
  });

  router.post('/ards/config', (req, res) => {
    const rawThreshold = req.body?.alertThresholdSf;
    if (!isFiniteInRange(rawThreshold, 240, 360)) {
      res.status(400).json({
        error: 'ARDS alert S/F threshold must be a number between 240 and 360 (default 315).',
      });
      return;
    }
    const alertThresholdSf = analyticsEngine.setArdsAlertThreshold(rawThreshold);
    res.json({ alertThresholdSf, snapshot: getSnapshotWithMetrics() });
  });

  router.post('/ards/batch-warmup', (req, res) => {
    const countRaw = req.body?.count;
    if (countRaw !== undefined && !isFiniteInRange(countRaw, 1, 30)) {
      res.status(400).json({ error: 'Warm-up count must be a number between 1 and 30.' });
      return;
    }
    const count = countRaw !== undefined ? Math.floor(countRaw) : 28;
    const allowedScenarios = new Set(['normal', 'mild', 'moderate', 'severe']);
    const rawScenario = req.body?.scenario;
    const scenario =
      typeof rawScenario === 'string' && allowedScenarios.has(rawScenario) ? rawScenario : 'moderate';

    for (let i = 0; i < count; i++) {
      let spo2 = 92.2 + (Math.random() - 0.5) * 2.2;
      let fio2 = 0.44;
      let pulseRate = 94 + (Math.random() - 0.5) * 10;
      if (scenario === 'severe') {
        spo2 = 85.8 + (Math.random() - 0.5) * 2.6;
        fio2 = 0.65;
        pulseRate = 114 + (Math.random() - 0.5) * 12;
      } else if (scenario === 'normal') {
        spo2 = 96.0 + (Math.random() - 0.5) * 1.4;
        fio2 = 0.25;
        pulseRate = 74 + (Math.random() - 0.5) * 8;
      } else if (scenario === 'mild') {
        spo2 = 93.6 + (Math.random() - 0.5) * 2.0;
        fio2 = 0.34;
        pulseRate = 84 + (Math.random() - 0.5) * 8;
      }
      spo2 = Math.max(70, Math.min(97, Number(spo2.toFixed(1))));
      analyticsEngine.processArdsReading({
        patientId: 'PT-ICU-01',
        spo2,
        fio2,
        pulseRate: Math.round(pulseRate),
        perfusionIndex: Number((2.4 + Math.random() * 2.2).toFixed(2)),
        signalStrength: Math.round(78 + Math.random() * 18),
        source: 'simulation',
      });
    }
    res.status(201).json({ snapshot: getSnapshotWithMetrics() });
  });

  // ── Case Study II: Blood Pressure / Hypotension Prediction ────────────────
  router.post('/bp/reading', (req, res) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validation = validateBpInput(body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.message, fieldErrors: validation.fieldErrors });
      return;
    }

    const record = analyticsEngine.processBpReading(validation.value);
    res.status(201).json({ record, snapshot: getSnapshotWithMetrics() });
  });

  // ── Case Study III: Body Composition / Heat Index ─────────────────────────
  router.post('/heat/reading', (req, res) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const validation = validateHeatInput(body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.message, fieldErrors: validation.fieldErrors });
      return;
    }

    const record = analyticsEngine.processHeatReading(validation.value);
    res.status(201).json({ record, snapshot: getSnapshotWithMetrics() });
  });

  // ── Security: Pseudonymisation, Encrypted Vault, Tamper Test, Paillier ────
  router.post('/security/pseudonymise', (req, res) => {
    const rawId = typeof req.body?.patientId === 'string' ? req.body.patientId.trim() : '';
    if (!rawId || rawId.length > 64) {
      res.status(400).json({ error: 'Provide a patient identifier (1–64 characters).' });
      return;
    }
    res.json({
      inputPreview: rawId,
      pseudonymId: pseudonymisePatientId(rawId),
      method: 'HMAC-SHA256 (server-side secret salt, truncated token)',
    });
  });

  router.get('/security/vault', (_req, res) => {
    res.json({ records: listEncryptedReadings(50) });
  });

  router.post('/security/vault/:id/tamper', (req, res) => {
    const id = req.params.id;
    if (!/^[A-Z]+-[a-f0-9-]+$/i.test(id)) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }
    const updated = tamperEncryptedReading(id);
    if (!updated) {
      res.status(404).json({ error: 'Encrypted record not found.' });
      return;
    }
    res.json({ record: updated });
  });

  router.post('/security/vault/:id/restore', (req, res) => {
    const id = req.params.id;
    if (!/^[A-Z]+-[a-f0-9-]+$/i.test(id)) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }
    const updated = restoreEncryptedReading(id);
    if (!updated) {
      res.status(404).json({ error: 'Encrypted record not found.' });
      return;
    }
    res.json({ record: updated });
  });

  router.post('/security/vault/:id/verify', (req, res) => {
    const id = req.params.id;
    if (!/^[A-Z]+-[a-f0-9-]+$/i.test(id)) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }
    const result = verifyEncryptedReading(id);
    if (!result.found) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  router.post('/security/paillier/aggregate', (req, res) => {
    const metric = typeof req.body?.metric === 'string' ? req.body.metric : 'MAP';
    const customValues = Array.isArray(req.body?.values) ? req.body.values : null;

    let entries: Array<{ label: string; pseudonymId: string; value: number }> = [];

    if (customValues && customValues.length >= 2 && customValues.length <= 20) {
      const validNumbers: number[] = customValues.filter((v: unknown): v is number =>
        isFiniteInRange(v, 0, 1000),
      );
      if (validNumbers.length < 2) {
        res.status(400).json({ error: 'Provide at least 2 valid numeric values (0–1000).' });
        return;
      }
      entries = validNumbers.map((val: number, idx: number) => ({
        label: `Node #${idx + 1}`,
        pseudonymId: pseudonymisePatientId(`AGG-NODE-${idx + 1}`),
        value: val,
      }));
    } else {
      const snap = analyticsEngine.getSnapshot();
      if (metric === 'SPO2' && snap.ards.readings.length >= 2) {
        entries = snap.ards.readings.slice(-6).map((r, idx) => ({
          label: `Oximeter #${idx + 1}`,
          pseudonymId: r.pseudonymId,
          value: r.spo2,
        }));
      } else if (metric === 'HEAT_INDEX_F' && snap.heat.readings.length >= 2) {
        entries = snap.heat.readings.slice(-6).map((r, idx) => ({
          label: `${r.personId} #${idx + 1}`,
          pseudonymId: r.pseudonymId,
          value: r.heatIndexF,
        }));
      } else if (snap.bp.readings.length >= 2) {
        entries = snap.bp.readings.slice(-6).map((r, idx) => ({
          label: `BP Reading #${idx + 1}`,
          pseudonymId: r.pseudonymId,
          value: r.map,
        }));
      } else {
        const defaults =
          metric === 'SPO2'
            ? [94.2, 92.8, 95.1, 91.5, 93.4]
            : metric === 'HEAT_INDEX_F'
              ? [91.4, 96.8, 104.2, 88.5, 101.6]
              : [82.3, 76.7, 71.0, 68.4, 79.2];
        entries = defaults.map((val, idx) => ({
          label: `Edge Sample #${idx + 1}`,
          pseudonymId: pseudonymisePatientId(`DEMO-PT-${idx + 1}`),
          value: val,
        }));
      }
    }

    const result = runPaillierAggregationDemo(metric, entries, 10);
    res.json(result);
  });

  // ── Edge Cloud Link Mode & Global / Scoped Reset ──────────────────────────
  router.post('/edge/cloud-mode', (req, res) => {
    const mode = req.body?.mode;
    if (mode !== 'ONLINE_ENCRYPTED_SYNC' && mode !== 'EDGE_AUTONOMOUS_OFFLINE') {
      res.status(400).json({ error: 'Invalid cloud simulation mode.' });
      return;
    }
    analyticsEngine.cloudSimulationMode = mode;
    res.json({ cloudSimulationMode: mode, snapshot: getSnapshotWithMetrics() });
  });

  router.post('/reset', (req, res) => {
    const scope = req.body?.scope ?? 'ALL';
    if (scope !== 'ALL' && scope !== 'ARDS' && scope !== 'BP' && scope !== 'HEAT') {
      res.status(400).json({ error: 'Invalid reset scope.' });
      return;
    }
    analyticsEngine.reset(scope);
    res.json({ reset: scope, snapshot: getSnapshotWithMetrics() });
  });

  return router;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ error: 'Malformed JSON request payload.' });
        return;
      }
      next(err);
    },
  );

  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI EdgeCare server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI EdgeCare server:', err);
  process.exit(1);
});
