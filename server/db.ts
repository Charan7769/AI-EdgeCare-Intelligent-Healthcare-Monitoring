import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AlertLogEntry,
  EdgePipelineEvent,
  EncryptedVaultRecord,
  VaultStats,
} from '../src/shared/types.ts';
import { decryptPayloadAesGcm, encryptPayloadAesGcm } from './crypto.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.resolve(DATA_DIR, 'edgecare.sqlite');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS encrypted_readings (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL DEFAULT 'SES-DEMO-01',
    timestamp TEXT NOT NULL,
    pseudonym_id TEXT NOT NULL,
    case_study TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    iv_hex TEXT NOT NULL,
    auth_tag_hex TEXT NOT NULL,
    ciphertext_hex TEXT NOT NULL,
    original_ciphertext_hex TEXT NOT NULL,
    tampered INTEGER NOT NULL DEFAULT 0,
    verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
    summary_label TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL DEFAULT 'SES-DEMO-01',
    timestamp TEXT NOT NULL,
    case_study TEXT NOT NULL,
    pseudonym_id TEXT NOT NULL,
    severity TEXT NOT NULL,
    status_code TEXT NOT NULL,
    message TEXT NOT NULL,
    metric_summary TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS edge_events (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL DEFAULT 'SES-DEMO-01',
    timestamp TEXT NOT NULL,
    device_id TEXT NOT NULL,
    case_study TEXT NOT NULL,
    pseudonym_id TEXT NOT NULL,
    raw_preview TEXT NOT NULL,
    preprocess_summary TEXT NOT NULL,
    analytics_result TEXT NOT NULL,
    local_alert INTEGER NOT NULL,
    preprocess_ms REAL NOT NULL,
    analytics_ms REAL NOT NULL,
    total_latency_ms REAL NOT NULL,
    raw_bytes INTEGER NOT NULL,
    encrypted_summary_bytes INTEGER NOT NULL,
    cloud_summary_hash TEXT NOT NULL,
    cloud_status TEXT NOT NULL
  );
`);

// Safely migrate pre-existing SQLite tables that predate session_id
const MIGRATION_TABLES = ['encrypted_readings', 'alerts', 'edge_events'] as const;
for (const table of MIGRATION_TABLES) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === 'session_id')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN session_id TEXT NOT NULL DEFAULT 'SES-DEMO-01'`);
  }
}

const insertEncryptedStmt = db.prepare(`
  INSERT INTO encrypted_readings (
    id, session_id, timestamp, pseudonym_id, case_study, algorithm,
    iv_hex, auth_tag_hex, ciphertext_hex, original_ciphertext_hex,
    tampered, verification_status, summary_label
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'UNVERIFIED', ?)
`);

const listEncryptedStmt = db.prepare(`
  SELECT id, session_id, timestamp, pseudonym_id, case_study, algorithm,
         iv_hex, auth_tag_hex, ciphertext_hex, tampered, verification_status, summary_label
  FROM encrypted_readings
  ORDER BY timestamp DESC
  LIMIT ?
`);

const getEncryptedByIdStmt = db.prepare(`
  SELECT id, session_id, timestamp, pseudonym_id, case_study, algorithm,
         iv_hex, auth_tag_hex, ciphertext_hex, original_ciphertext_hex,
         tampered, verification_status, summary_label
  FROM encrypted_readings
  WHERE id = ?
`);

const updateTamperStmt = db.prepare(`
  UPDATE encrypted_readings
  SET ciphertext_hex = ?, tampered = ?, verification_status = 'UNVERIFIED'
  WHERE id = ?
`);

const updateVerificationStmt = db.prepare(`
  UPDATE encrypted_readings
  SET verification_status = ?
  WHERE id = ?
`);

const countEncryptedStmt = db.prepare(`SELECT COUNT(*) as total FROM encrypted_readings`);
const vaultStatsStmt = db.prepare(`
  SELECT
    COUNT(*) as total,
    SUM(CASE WHEN verification_status = 'VERIFIED' THEN 1 ELSE 0 END) as verified,
    SUM(CASE WHEN tampered = 1 OR verification_status = 'TAMPER_DETECTED' THEN 1 ELSE 0 END) as tampered
  FROM encrypted_readings
`);

const insertAlertStmt = db.prepare(`
  INSERT INTO alerts (
    id, session_id, timestamp, case_study, pseudonym_id, severity, status_code, message, metric_summary
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const listAlertsStmt = db.prepare(`
  SELECT id, session_id, timestamp, case_study, pseudonym_id, severity, status_code, message, metric_summary
  FROM alerts
  ORDER BY timestamp DESC
  LIMIT ?
`);

const insertEdgeEventStmt = db.prepare(`
  INSERT INTO edge_events (
    id, session_id, timestamp, device_id, case_study, pseudonym_id,
    raw_preview, preprocess_summary, analytics_result, local_alert,
    preprocess_ms, analytics_ms, total_latency_ms,
    raw_bytes, encrypted_summary_bytes, cloud_summary_hash, cloud_status
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const listEdgeEventsStmt = db.prepare(`
  SELECT id, session_id, timestamp, device_id, case_study, pseudonym_id,
         raw_preview, preprocess_summary, analytics_result, local_alert,
         preprocess_ms, analytics_ms, total_latency_ms,
         raw_bytes, encrypted_summary_bytes, cloud_summary_hash, cloud_status
  FROM edge_events
  ORDER BY timestamp DESC
  LIMIT ?
`);

interface VaultDbRow {
  id: string;
  session_id: string;
  timestamp: string;
  pseudonym_id: string;
  case_study: string;
  algorithm: string;
  iv_hex: string;
  auth_tag_hex: string;
  ciphertext_hex: string;
  original_ciphertext_hex?: string;
  tampered: number;
  verification_status: string;
  summary_label: string;
}

function formatVaultRow(row: VaultDbRow): EncryptedVaultRecord {
  const ct = row.ciphertext_hex;
  return {
    id: row.id,
    sessionId: row.session_id,
    timestamp: row.timestamp,
    pseudonymId: row.pseudonym_id,
    caseStudy: row.case_study as 'ARDS' | 'BP' | 'HEAT',
    algorithm: 'AES-256-GCM',
    ivHex: row.iv_hex,
    authTagHex: row.auth_tag_hex,
    ciphertextPreview: ct.length > 36 ? `${ct.slice(0, 20)}…${ct.slice(-12)}` : ct,
    ciphertextBytes: Math.floor(ct.length / 2),
    tampered: row.tampered === 1,
    verificationStatus: row.verification_status as EncryptedVaultRecord['verificationStatus'],
    summaryLabel: row.summary_label,
  };
}

export function storeEncryptedReading(params: {
  id: string;
  sessionId: string;
  timestamp: string;
  pseudonymId: string;
  caseStudy: 'ARDS' | 'BP' | 'HEAT';
  payload: unknown;
  summaryLabel: string;
}): { record: EncryptedVaultRecord; ciphertextBytes: number } {
  const envelope = encryptPayloadAesGcm(params.payload);
  insertEncryptedStmt.run(
    params.id,
    params.sessionId,
    params.timestamp,
    params.pseudonymId,
    params.caseStudy,
    envelope.algorithm,
    envelope.ivHex,
    envelope.authTagHex,
    envelope.ciphertextHex,
    envelope.ciphertextHex,
    params.summaryLabel,
  );
  const ciphertextBytes = Math.floor(envelope.ciphertextHex.length / 2);
  return {
    ciphertextBytes,
    record: {
      id: params.id,
      sessionId: params.sessionId,
      timestamp: params.timestamp,
      pseudonymId: params.pseudonymId,
      caseStudy: params.caseStudy,
      algorithm: 'AES-256-GCM',
      ivHex: envelope.ivHex,
      authTagHex: envelope.authTagHex,
      ciphertextPreview:
        envelope.ciphertextHex.length > 36
          ? `${envelope.ciphertextHex.slice(0, 20)}…${envelope.ciphertextHex.slice(-12)}`
          : envelope.ciphertextHex,
      ciphertextBytes,
      tampered: false,
      verificationStatus: 'UNVERIFIED',
      summaryLabel: params.summaryLabel,
    },
  };
}

export function listEncryptedReadings(limit = 50): EncryptedVaultRecord[] {
  const rows = listEncryptedStmt.all(limit) as VaultDbRow[];
  return rows.map(formatVaultRow);
}

export function getEncryptedVaultCount(): number {
  const row = countEncryptedStmt.get() as { total: number };
  return row.total;
}

export function getVaultStats(): VaultStats {
  const row = vaultStatsStmt.get() as {
    total: number;
    verified: number | null;
    tampered: number | null;
  };
  const total = row.total ?? 0;
  const verified = row.verified ?? 0;
  const tampered = row.tampered ?? 0;
  const unverified = Math.max(0, total - verified - tampered);
  return { total, verified, tampered, unverified };
}

export function tamperEncryptedReading(id: string): EncryptedVaultRecord | null {
  const row = getEncryptedByIdStmt.get(id) as (VaultDbRow & { original_ciphertext_hex: string }) | undefined;
  if (!row) return null;

  // Flip a byte in the stored ciphertext to simulate unauthorized database modification
  const buf = Buffer.from(row.original_ciphertext_hex, 'hex');
  if (buf.length > 0) {
    const targetIdx = Math.min(4, buf.length - 1);
    buf[targetIdx] = buf[targetIdx] ^ 0xff;
  }
  const mutatedHex = buf.toString('hex');
  updateTamperStmt.run(mutatedHex, 1, id);

  const updated = getEncryptedByIdStmt.get(id) as VaultDbRow;
  return formatVaultRow(updated);
}

export function restoreEncryptedReading(id: string): EncryptedVaultRecord | null {
  const row = getEncryptedByIdStmt.get(id) as (VaultDbRow & { original_ciphertext_hex: string }) | undefined;
  if (!row) return null;

  updateTamperStmt.run(row.original_ciphertext_hex, 0, id);
  const updated = getEncryptedByIdStmt.get(id) as VaultDbRow;
  return formatVaultRow(updated);
}

export function verifyEncryptedReading(id: string): {
  found: boolean;
  valid: boolean;
  record?: EncryptedVaultRecord;
  decryptedPayload?: unknown;
  error?: string;
} {
  const row = getEncryptedByIdStmt.get(id) as VaultDbRow | undefined;
  if (!row) return { found: false, valid: false, error: 'Record not found' };

  const result = decryptPayloadAesGcm(row.ciphertext_hex, row.iv_hex, row.auth_tag_hex);
  const nextStatus = result.ok ? 'VERIFIED' : 'TAMPER_DETECTED';
  updateVerificationStmt.run(nextStatus, id);

  const updated = getEncryptedByIdStmt.get(id) as VaultDbRow;
  if (result.ok) {
    return {
      found: true,
      valid: true,
      record: formatVaultRow(updated),
      decryptedPayload: result.data,
    };
  }
  return {
    found: true,
    valid: false,
    record: formatVaultRow(updated),
    error: `AES-256-GCM integrity failure: ${result.error}`,
  };
}

export function saveAlert(entry: AlertLogEntry): void {
  insertAlertStmt.run(
    entry.id,
    entry.sessionId,
    entry.timestamp,
    entry.caseStudy,
    entry.pseudonymId,
    entry.severity,
    entry.statusCode,
    entry.message,
    entry.metricSummary,
  );
}

export function listAlerts(limit = 80): AlertLogEntry[] {
  const rows = listAlertsStmt.all(limit) as Array<{
    id: string;
    session_id: string;
    timestamp: string;
    case_study: string;
    pseudonym_id: string;
    severity: string;
    status_code: string;
    message: string;
    metric_summary: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    timestamp: r.timestamp,
    caseStudy: r.case_study as 'ARDS' | 'BP' | 'HEAT',
    pseudonymId: r.pseudonym_id,
    severity: r.severity as AlertLogEntry['severity'],
    statusCode: r.status_code,
    message: r.message,
    metricSummary: r.metric_summary,
  }));
}

export function saveEdgeEvent(ev: EdgePipelineEvent): void {
  insertEdgeEventStmt.run(
    ev.id,
    ev.sessionId,
    ev.timestamp,
    ev.deviceId,
    ev.caseStudy,
    ev.pseudonymId,
    ev.rawPreview,
    ev.preprocessSummary,
    ev.analyticsResult,
    ev.localAlert ? 1 : 0,
    ev.preprocessMs,
    ev.analyticsMs,
    ev.totalLatencyMs,
    ev.rawBytes,
    ev.encryptedSummaryBytes,
    ev.cloudSummaryHash,
    ev.cloudStatus,
  );
}

export function listEdgeEvents(limit = 60): EdgePipelineEvent[] {
  const rows = listEdgeEventsStmt.all(limit) as Array<{
    id: string;
    session_id: string;
    timestamp: string;
    device_id: string;
    case_study: string;
    pseudonym_id: string;
    raw_preview: string;
    preprocess_summary: string;
    analytics_result: string;
    local_alert: number;
    preprocess_ms: number;
    analytics_ms: number;
    total_latency_ms: number;
    raw_bytes: number;
    encrypted_summary_bytes: number;
    cloud_summary_hash: string;
    cloud_status: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    timestamp: r.timestamp,
    deviceId: r.device_id,
    caseStudy: r.case_study as 'ARDS' | 'BP' | 'HEAT',
    pseudonymId: r.pseudonym_id,
    rawPreview: r.raw_preview,
    preprocessSummary: r.preprocess_summary,
    analyticsResult: r.analytics_result,
    localAlert: r.local_alert === 1,
    preprocessMs: r.preprocess_ms,
    analyticsMs: r.analytics_ms,
    totalLatencyMs: r.total_latency_ms,
    rawBytes: r.raw_bytes,
    encryptedSummaryBytes: r.encrypted_summary_bytes,
    cloudSummaryHash: r.cloud_summary_hash,
    cloudStatus: r.cloud_status as EdgePipelineEvent['cloudStatus'],
  }));
}

export function clearDatabaseTables(scope: 'ALL' | 'ARDS' | 'BP' | 'HEAT' = 'ALL'): void {
  if (scope === 'ALL') {
    db.exec('DELETE FROM encrypted_readings; DELETE FROM alerts; DELETE FROM edge_events;');
    return;
  }
  db.prepare('DELETE FROM encrypted_readings WHERE case_study = ?').run(scope);
  db.prepare('DELETE FROM alerts WHERE case_study = ?').run(scope);
  db.prepare('DELETE FROM edge_events WHERE case_study = ?').run(scope);
}
