import type {
  ArdsReadingInput,
  ArdsReadingRecord,
  BpReadingInput,
  BpReadingRecord,
  DashboardSnapshot,
  EncryptedVaultRecord,
  HeatReadingInput,
  HeatReadingRecord,
  PaillierAggregationResult,
} from '../shared/types.ts';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export function fetchSnapshot(): Promise<DashboardSnapshot> {
  return requestJson<DashboardSnapshot>('/api/state');
}

export function startNewSessionApi(): Promise<{ sessionId: string; snapshot: DashboardSnapshot }> {
  return requestJson('/api/session/new', { method: 'POST' });
}

export function loadSampleSessionApi(): Promise<{ sessionId: string; snapshot: DashboardSnapshot }> {
  return requestJson('/api/demo/seed', { method: 'POST' });
}

export function submitArdsReading(
  input: ArdsReadingInput,
): Promise<{ record: ArdsReadingRecord; snapshot: DashboardSnapshot }> {
  return requestJson('/api/ards/reading', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateArdsConfigApi(
  alertThresholdSf: number,
): Promise<{ alertThresholdSf: number; snapshot: DashboardSnapshot }> {
  return requestJson('/api/ards/config', {
    method: 'POST',
    body: JSON.stringify({ alertThresholdSf }),
  });
}

export function batchWarmupArds(
  count: number,
  scenario: 'normal' | 'mild' | 'moderate' | 'severe',
): Promise<{ snapshot: DashboardSnapshot }> {
  return requestJson('/api/ards/batch-warmup', {
    method: 'POST',
    body: JSON.stringify({ count, scenario }),
  });
}

export function submitBpReading(
  input: BpReadingInput,
): Promise<{ record: BpReadingRecord; snapshot: DashboardSnapshot }> {
  return requestJson('/api/bp/reading', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function submitHeatReading(
  input: HeatReadingInput,
): Promise<{ record: HeatReadingRecord; snapshot: DashboardSnapshot }> {
  return requestJson('/api/heat/reading', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function pseudonymisePatient(
  patientId: string,
): Promise<{ inputPreview: string; pseudonymId: string; method: string }> {
  return requestJson('/api/security/pseudonymise', {
    method: 'POST',
    body: JSON.stringify({ patientId }),
  });
}

export function fetchEncryptedVault(): Promise<{ records: EncryptedVaultRecord[] }> {
  return requestJson('/api/security/vault');
}

export function tamperVaultRecord(id: string): Promise<{ record: EncryptedVaultRecord }> {
  return requestJson(`/api/security/vault/${encodeURIComponent(id)}/tamper`, {
    method: 'POST',
  });
}

export function restoreVaultRecord(id: string): Promise<{ record: EncryptedVaultRecord }> {
  return requestJson(`/api/security/vault/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
  });
}

export function verifyVaultRecord(id: string): Promise<{
  found: boolean;
  valid: boolean;
  record?: EncryptedVaultRecord;
  decryptedPayload?: unknown;
  error?: string;
}> {
  return requestJson(`/api/security/vault/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
  });
}

export function runPaillierAggregation(params: {
  metric: 'MAP' | 'SPO2' | 'HEAT_INDEX_F';
  values?: number[];
}): Promise<PaillierAggregationResult> {
  return requestJson('/api/security/paillier/aggregate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function setCloudMode(
  mode: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE',
): Promise<{ cloudSimulationMode: string; snapshot: DashboardSnapshot }> {
  return requestJson('/api/edge/cloud-mode', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export function resetSystem(
  scope: 'ALL' | 'ARDS' | 'BP' | 'HEAT' = 'ALL',
): Promise<{ reset: string; snapshot: DashboardSnapshot }> {
  return requestJson('/api/reset', {
    method: 'POST',
    body: JSON.stringify({ scope }),
  });
}

// Neutralize CSV formula injection (Excel/Sheets) and trigger client download
function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[\t\r]|^\s*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
