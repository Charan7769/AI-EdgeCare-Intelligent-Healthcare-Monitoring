import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  Unlock,
} from 'lucide-react';
import { StatusText } from '../components/StatusText.tsx';
import { useEdgeCare } from '../context/EdgeCareContext.tsx';
import {
  fetchEncryptedVault,
  pseudonymisePatient,
  restoreVaultRecord,
  runPaillierAggregation,
  tamperVaultRecord,
  verifyVaultRecord,
} from '../lib/api.ts';
import {
  type BrowserAesDemoState,
  browserAesDecrypt,
  browserAesEncrypt,
  flipCiphertextByte,
} from '../lib/webCryptoDemo.ts';
import type { EncryptedVaultRecord, PaillierAggregationResult } from '../shared/types.ts';

export function SecurityView() {
  const { snapshot, refresh } = useEdgeCare();

  // 1. Pseudonymisation state
  const [rawPatientId, setRawPatientId] = useState('PT-ICU-2026-042');
  const [pseudoResult, setPseudoResult] = useState<{
    inputPreview: string;
    pseudonymId: string;
    method: string;
  } | null>(null);
  const [pseudoError, setPseudoError] = useState<string | null>(null);

  // 2. Browser Web Crypto API AES-256-GCM state
  const [browserPayload, setBrowserPayload] = useState(
    JSON.stringify(
      {
        pseudonymId: 'PSN-DEMO-01',
        spo2: 91.4,
        pulseRate: 96,
        fio2: 0.45,
        sfRatio: 203.1,
        status: 'MODERATE_RANGE',
      },
      null,
      2,
    ),
  );
  const [browserAes, setBrowserAes] = useState<BrowserAesDemoState | null>(null);
  const [browserVerifyResult, setBrowserVerifyResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // 3. Server SQLite Encrypted Vault state
  const [vaultRecords, setVaultRecords] = useState<EncryptedVaultRecord[]>([]);
  const [vaultLoading, setVaultLoading] = useState(true);
  const [vaultInspection, setVaultInspection] = useState<{
    recordId: string;
    valid: boolean;
    payload?: unknown;
    error?: string;
  } | null>(null);

  // 4. Paillier Homomorphic Aggregation state
  const [paillierMetric, setPaillierMetric] = useState<'MAP' | 'SPO2' | 'HEAT_INDEX_F'>('MAP');
  const [paillierCustomInput, setPaillierCustomInput] = useState('');
  const [paillierResult, setPaillierResult] = useState<PaillierAggregationResult | null>(null);
  const [paillierBusy, setPaillierBusy] = useState(false);
  const [paillierError, setPaillierError] = useState<string | null>(null);

  const loadVault = useCallback(async () => {
    setVaultLoading(true);
    try {
      const res = await fetchEncryptedVault();
      setVaultRecords(res.records);
    } finally {
      setVaultLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  const handlePseudonymise = async (e: React.FormEvent) => {
    e.preventDefault();
    setPseudoError(null);
    try {
      const res = await pseudonymisePatient(rawPatientId);
      setPseudoResult(res);
    } catch (err) {
      setPseudoError(err instanceof Error ? err.message : 'Pseudonymisation failed.');
    }
  };

  const handleBrowserEncrypt = async () => {
    setBrowserVerifyResult(null);
    try {
      const encrypted = await browserAesEncrypt(browserPayload);
      setBrowserAes(encrypted);
    } catch (err) {
      setBrowserVerifyResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Web Crypto encryption failed.',
      });
    }
  };

  const handleBrowserTamper = () => {
    if (!browserAes) return;
    const mutated = flipCiphertextByte(browserAes.ciphertextHex);
    setBrowserAes({ ...browserAes, tamperedCiphertextHex: mutated });
    setBrowserVerifyResult(null);
  };

  const handleBrowserRestore = () => {
    if (!browserAes) return;
    setBrowserAes({ ...browserAes, tamperedCiphertextHex: null });
    setBrowserVerifyResult(null);
  };

  const handleBrowserDecrypt = async () => {
    if (!browserAes) return;
    const activeCipher = browserAes.tamperedCiphertextHex ?? browserAes.ciphertextHex;
    const res = await browserAesDecrypt(activeCipher, browserAes.ivHex);
    if (res.ok) {
      setBrowserVerifyResult({
        ok: true,
        message: `Authenticated decryption succeeded in ${res.latencyMs} ms. Recovered payload matches original.`,
      });
    } else {
      setBrowserVerifyResult({
        ok: false,
        message: res.error,
      });
    }
  };

  const handleVaultTamper = async (id: string) => {
    const res = await tamperVaultRecord(id);
    setVaultRecords((prev) => prev.map((r) => (r.id === id ? res.record : r)));
    setVaultInspection(null);
    void refresh();
  };

  const handleVaultRestore = async (id: string) => {
    const res = await restoreVaultRecord(id);
    setVaultRecords((prev) => prev.map((r) => (r.id === id ? res.record : r)));
    setVaultInspection(null);
    void refresh();
  };

  const handleVaultVerify = async (id: string) => {
    const res = await verifyVaultRecord(id);
    if (res.record) {
      setVaultRecords((prev) => prev.map((r) => (r.id === id ? res.record! : r)));
    }
    setVaultInspection({
      recordId: id,
      valid: res.valid,
      payload: res.decryptedPayload,
      error: res.error,
    });
    void refresh();
  };

  const handleRunPaillier = async () => {
    setPaillierBusy(true);
    setPaillierError(null);
    try {
      let values: number[] | undefined;
      if (paillierCustomInput.trim().length > 0) {
        const parsed = paillierCustomInput
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n));
        if (parsed.length < 2) {
          setPaillierError(
            'Enter at least 2 comma-separated numeric readings (or leave blank to use live telemetry).',
          );
          setPaillierBusy(false);
          return;
        }
        values = parsed;
      }
      const res = await runPaillierAggregation({ metric: paillierMetric, values });
      setPaillierResult(res);
    } catch (err) {
      setPaillierError(err instanceof Error ? err.message : 'Paillier aggregation failed.');
    } finally {
      setPaillierBusy(false);
    }
  };

  const vaultStats = snapshot?.vaultStats ?? {
    total: vaultRecords.length,
    verified: vaultRecords.filter((r) => r.verificationStatus === 'VERIFIED').length,
    tampered: vaultRecords.filter((r) => r.tampered || r.verificationStatus === 'TAMPER_DETECTED').length,
    unverified: vaultRecords.filter((r) => !r.tampered && r.verificationStatus === 'UNVERIFIED').length,
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Privacy-Preserving Healthcare Edge Security · Non-Extractable Keys · Authenticated Storage
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Healthcare Data Security Laboratory
        </h1>
      </div>

      {/* Security Status Indicators Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">AES-256-GCM Encryption</div>
          <div className="mt-1.5 font-mono text-lg font-semibold text-teal-700">ACTIVE</div>
          <div className="mt-1 text-xs text-slate-500">
            128-bit auth tags · {vaultStats.total} encrypted rows
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">HMAC-SHA256 Pseudonymisation</div>
          <div className="mt-1.5 font-mono text-lg font-semibold text-teal-700">ENFORCED</div>
          <div className="mt-1 text-xs text-slate-500">
            Direct patient IDs stripped prior to storage
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Paillier Homomorphic Engine</div>
          <div className="mt-1.5 font-mono text-lg font-semibold text-blue-700">READY</div>
          <div className="mt-1 text-xs text-slate-500">
            Private keys held strictly in server memory
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Vault Integrity Status</div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-lg font-semibold text-slate-900">{vaultStats.verified}</span>
            <span className="text-xs text-teal-700">verified</span>
            <span className="text-slate-300">·</span>
            <span
              className={`text-lg font-semibold ${
                vaultStats.tampered > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {vaultStats.tampered}
            </span>
            <span className="text-xs text-slate-500">tampered</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {vaultStats.unverified} awaiting manual verification
          </div>
        </div>
      </div>

      {/* Key Isolation Guarantee Notice */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-700 flex items-center gap-3">
        <KeyRound className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold text-slate-900">Private Key Isolation Enforced:</span>{' '}
          Server AES-256-GCM keys, HMAC pseudonymisation salts, and Paillier private keys remain
          exclusively in backend memory and are never returned in API responses, UI state, or logs.
          Browser Web Crypto AES-256-GCM keys are generated with{' '}
          <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
            extractable: false
          </code>
          .
        </p>
      </div>

      {/* Row 1: Pseudonymisation + Browser Web Crypto API AES-256-GCM */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Patient Pseudonymisation */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              1. Patient Pseudonymisation (HMAC-SHA256)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Replaces direct patient identifiers with unlinkable tokens before edge storage or cloud summary transmission.
            </p>
          </div>

          <form onSubmit={handlePseudonymise} className="space-y-3">
            <div>
              <label htmlFor="raw-patient-id" className="block text-xs font-medium text-slate-700">
                Raw Patient / Device Identifier
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="raw-patient-id"
                  type="text"
                  value={rawPatientId}
                  onChange={(e) => setRawPatientId(e.target.value)}
                  placeholder="e.g. PT-ICU-2026-042"
                  className="flex-1 px-3 py-2 font-mono text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  Pseudonymise
                </button>
              </div>
            </div>
            {pseudoError && <p className="text-xs text-red-700">{pseudoError}</p>}
          </form>

          {pseudoResult && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Input Identifier</span>
                <span className="font-mono text-slate-700">{pseudoResult.inputPreview}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Generated Pseudonym</span>
                <span className="font-mono font-semibold text-teal-700 text-sm">
                  {pseudoResult.pseudonymId}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200 text-slate-500">
                {pseudoResult.method}
              </div>
            </div>
          )}
        </section>

        {/* Browser Web Crypto API AES-256-GCM */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              2. Browser Web Crypto API (AES-256-GCM) &amp; Tamper Test
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Encrypts telemetry directly in the browser using{' '}
              <code className="font-mono">window.crypto.subtle</code> with a non-extractable 256-bit
              key and 128-bit GCM authentication tag.
            </p>
          </div>

          <div className="space-y-3">
            <label htmlFor="browser-payload" className="block text-xs font-medium text-slate-700">
              Telemetry JSON Payload to Encrypt
            </label>
            <textarea
              id="browser-payload"
              rows={4}
              value={browserPayload}
              onChange={(e) => setBrowserPayload(e.target.value)}
              className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleBrowserEncrypt()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Encrypt with Web Crypto
              </button>
              {browserAes && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleBrowserDecrypt()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
                  >
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    Verify &amp; Decrypt
                  </button>
                  {!browserAes.tamperedCiphertextHex ? (
                    <button
                      type="button"
                      onClick={handleBrowserTamper}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Flip 1 Ciphertext Byte (Tamper)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleBrowserRestore}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 whitespace-nowrap"
                    >
                      Restore Intact Ciphertext
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {browserAes && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs font-mono">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-500">Key Handle (Non-Extractable):</span>
                <span className="text-slate-800">{browserAes.keyFingerprint}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-500">96-bit Random IV (Hex):</span>
                <span className="text-blue-700">{browserAes.ivHex}</span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  Ciphertext + 128-bit GCM Tag ({browserAes.ciphertextLength} bytes
                  {browserAes.tamperedCiphertextHex ? ' · TAMPERED' : ''}):
                </span>
                <div
                  className={`mt-1 p-2 rounded border break-all text-[11px] ${
                    browserAes.tamperedCiphertextHex
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {(browserAes.tamperedCiphertextHex ?? browserAes.ciphertextHex).slice(0, 180)}…
                </div>
              </div>
            </div>
          )}

          {browserVerifyResult && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                browserVerifyResult.ok
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {browserVerifyResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{browserVerifyResult.message}</span>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Paillier Homomorphic Encryption Aggregation */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              3. Paillier Homomorphic Encrypted Aggregation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Demonstrates additive homomorphism:{' '}
              <code className="font-mono">E(m₁) · E(m₂) mod n² = E(m₁ + m₂)</code>. The edge
              aggregator computes the sum over ciphertexts without decrypting individual patient
              readings, and only the trusted backend decrypts the aggregate.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRunPaillier()}
            disabled={paillierBusy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sigma className="h-4 w-4" aria-hidden="true" />
            {paillierBusy ? 'Computing Homomorphic Product...' : 'Run Paillier Aggregation'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="paillier-metric" className="block text-xs font-medium text-slate-700">
              Telemetry Metric to Aggregate
            </label>
            <select
              id="paillier-metric"
              value={paillierMetric}
              onChange={(e) => setPaillierMetric(e.target.value as 'MAP' | 'SPO2' | 'HEAT_INDEX_F')}
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="MAP">Blood Pressure MAP (mmHg) — uses live readings if available</option>
              <option value="SPO2">Pulse Oximeter SpO2 (%) — uses live readings if available</option>
              <option value="HEAT_INDEX_F">Body Scale Heat Index (°F) — uses live readings if available</option>
            </select>
          </div>
          <div>
            <label htmlFor="paillier-custom" className="block text-xs font-medium text-slate-700">
              Optional Custom Values (comma-separated, leave blank for live data)
            </label>
            <input
              id="paillier-custom"
              type="text"
              value={paillierCustomInput}
              onChange={(e) => setPaillierCustomInput(e.target.value)}
              placeholder="e.g. 82.4, 76.1, 69.5, 74.8, 80.2"
              className="mt-1 w-full px-3 py-2 font-mono text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {paillierError && <p className="text-xs text-red-700">{paillierError}</p>}

        {paillierResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Public Modulus n ({paillierResult.keyBits}-bit)</div>
                <div className="mt-1 font-mono text-slate-900 truncate">
                  {paillierResult.publicKeyNPreview}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Encrypted Product C_sum</div>
                <div className="mt-1 font-mono text-blue-700 truncate">
                  {paillierResult.encryptedProductPreview}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">Trusted Decrypted Sum / Mean</div>
                <div className="mt-1 font-mono tabular-nums font-semibold text-teal-700 text-sm">
                  {paillierResult.decryptedSum} / {paillierResult.decryptedMean}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-slate-500">
                  Plaintext Verification ({paillierResult.computeLatencyMs} ms)
                </div>
                <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900 text-sm">
                  {paillierResult.plaintextSum} / {paillierResult.plaintextMean}{' '}
                  <span className="text-teal-700 text-xs">
                    ({paillierResult.exactMatch ? 'Exact Match' : 'Diff'})
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-3">Edge Node</th>
                    <th className="py-2 pr-3">Pseudonym</th>
                    <th className="py-2 pr-3 text-right">Original Value</th>
                    <th className="py-2 pr-3 text-right">
                      Scaled Integer (×{paillierResult.scaleFactor})
                    </th>
                    <th className="py-2">Paillier Ciphertext E(m)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {paillierResult.items.map((item, idx) => (
                    <tr key={`${item.label}-${idx}`} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 text-slate-800">{item.label}</td>
                      <td className="py-2 pr-3 text-slate-600">{item.pseudonymId}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-slate-900">
                        {item.plaintextValue}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-slate-600">
                        {item.scaledInt}
                      </td>
                      <td className="py-2 text-blue-700">{item.ciphertextPreview}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Row 3: Encrypted SQLite Vault & Tamper Detection */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              4. Encrypted SQLite Persistence Vault &amp; Tamper Detection
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Every reading persisted in <code className="font-mono">data/edgecare.sqlite</code> is
              encrypted with AES-256-GCM. Tamper with any row&apos;s stored ciphertext and run
              verification to observe authentication tag rejection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadVault()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Vault
          </button>
        </div>

        {vaultInspection && (
          <div
            className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
              vaultInspection.valid
                ? 'bg-teal-50 border-teal-200 text-teal-950'
                : 'bg-red-50 border-red-200 text-red-950'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {vaultInspection.valid ? (
                <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
              )}
              <span>
                Record {vaultInspection.recordId}:{' '}
                {vaultInspection.valid
                  ? 'AES-256-GCM Auth Tag Verified — Decryption Succeeded'
                  : 'Tamper Detected — Auth Tag Verification Failed'}
              </span>
            </div>
            {vaultInspection.valid && vaultInspection.payload !== undefined && (
              <pre className="p-2 bg-white/90 border border-teal-200 rounded font-mono text-[11px] overflow-x-auto text-slate-800">
                {JSON.stringify(vaultInspection.payload, null, 2)}
              </pre>
            )}
            {!vaultInspection.valid && vaultInspection.error && (
              <p className="font-mono text-red-800">{vaultInspection.error}</p>
            )}
          </div>
        )}

        {vaultLoading ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Loading encrypted SQLite records…
          </div>
        ) : vaultRecords.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            No encrypted records stored in SQLite yet. Run any Case Study simulation or submit a
            manual reading to populate the encrypted vault.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-3">Record ID</th>
                  <th className="py-2 pr-3">Session</th>
                  <th className="py-2 pr-3">Pseudonym</th>
                  <th className="py-2 pr-3">Module</th>
                  <th className="py-2 pr-3">Ciphertext Preview (SQLite)</th>
                  <th className="py-2 pr-3">Integrity Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {vaultRecords.slice(0, 15).map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-slate-800 whitespace-nowrap">
                      {rec.id}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">
                      {rec.sessionId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600 whitespace-nowrap">
                      {rec.pseudonymId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-700 whitespace-nowrap">
                      {rec.caseStudy}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {rec.ciphertextPreview}
                      {rec.tampered && (
                        <span className="ml-2 text-red-700 font-semibold">(Byte Mutated)</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <StatusText status={rec.verificationStatus} compact />
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => void handleVaultVerify(rec.id)}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                      >
                        Verify
                      </button>
                      {!rec.tampered ? (
                        <button
                          type="button"
                          onClick={() => void handleVaultTamper(rec.id)}
                          className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
                        >
                          Tamper
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleVaultRestore(rec.id)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded hover:bg-slate-200"
                        >
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
