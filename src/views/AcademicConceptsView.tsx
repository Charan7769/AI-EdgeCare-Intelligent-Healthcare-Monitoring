import { EDUCATIONAL_DISCLAIMER } from '../shared/types.ts';

export function AcademicConceptsView() {
  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-xs font-medium text-slate-500">
          23CIT73 – AI Edge Computing · Module V Reference &amp; Architecture Diagrams
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Academic Concepts &amp; System Architecture
        </h1>
      </div>

      {/* Visual Diagram 1: End-to-End IoT to Edge Healthcare Workflow */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Visual Architecture: IoT Healthcare Edge Monitoring Pipeline
          </h2>
          <p className="text-xs text-slate-500">
            End-to-end flow from bedside biomedical sensors through local edge inference to encrypted storage and optional cloud sync
          </p>
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 900 185"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="IoT Healthcare Edge Monitoring Pipeline Diagram"
          >
            <defs>
              <marker id="arrowSlate" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M 0 1 L 7 4 L 0 7 Z" fill="#64748B" />
              </marker>
            </defs>

            {/* Box 1: IoT Medical Sensors */}
            <rect x="10" y="25" width="185" height="135" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <text x="102" y="49" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
              1. IoT Medical Sensors
            </text>
            <text x="102" y="74" textAnchor="middle" fill="#334155" fontSize="10.5" fontFamily="monospace">
              Pulse Oximeter (SpO2/PR)
            </text>
            <text x="102" y="96" textAnchor="middle" fill="#334155" fontSize="10.5" fontFamily="monospace">
              BP Monitor (SBP/DBP/HR)
            </text>
            <text x="102" y="118" textAnchor="middle" fill="#334155" fontSize="10.5" fontFamily="monospace">
              BIA Scale + Temp/RH
            </text>
            <text x="102" y="144" textAnchor="middle" fill="#64748B" fontSize="10">
              Continuous Simulated Streams
            </text>

            <line x1="195" y1="92" x2="235" y2="92" stroke="#64748B" strokeWidth="1.75" markerEnd="url(#arrowSlate)" />

            {/* Box 2: Edge Preprocessing */}
            <rect x="238" y="25" width="190" height="135" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
            <text x="333" y="49" textAnchor="middle" fill="#1E3A8A" fontSize="12" fontWeight="700">
              2. Edge Preprocessing
            </text>
            <text x="333" y="74" textAnchor="middle" fill="#1E40AF" fontSize="10.5">
              Input Range Validation
            </text>
            <text x="333" y="96" textAnchor="middle" fill="#1E40AF" fontSize="10.5">
              POOR_SIGNAL Filtering
            </text>
            <text x="333" y="118" textAnchor="middle" fill="#1E40AF" fontSize="10.5">
              HMAC-SHA256 Pseudonym
            </text>
            <text x="333" y="144" textAnchor="middle" fill="#475569" fontSize="10">
              Derived: S/F, MAP, PP, BMI
            </text>

            <line x1="428" y1="92" x2="468" y2="92" stroke="#64748B" strokeWidth="1.75" markerEnd="url(#arrowSlate)" />

            {/* Box 3: Local Edge Analytics */}
            <rect x="471" y="25" width="195" height="135" rx="8" fill="#F0FDFA" stroke="#5EEAD4" strokeWidth="1.5" />
            <text x="568" y="49" textAnchor="middle" fill="#115E59" fontSize="12" fontWeight="700">
              3. Real-Time Edge Analytics
            </text>
            <text x="568" y="74" textAnchor="middle" fill="#0F766E" fontSize="10.5">
              30-Reading Median S/F
            </text>
            <text x="568" y="96" textAnchor="middle" fill="#0F766E" fontSize="10.5">
              10-Step LogReg Hypotension
            </text>
            <text x="568" y="118" textAnchor="middle" fill="#0F766E" fontSize="10.5">
              NWS Heat Index + Escalation
            </text>
            <text x="568" y="144" textAnchor="middle" fill="#B91C1C" fontSize="10" fontWeight="600">
              Sub-ms Local Alerts (Offline Safe)
            </text>

            <line x1="666" y1="92" x2="706" y2="92" stroke="#64748B" strokeWidth="1.75" markerEnd="url(#arrowSlate)" />

            {/* Box 4: Secure Storage & Cloud Summary */}
            <rect x="709" y="25" width="180" height="135" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <text x="799" y="49" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
              4. Vault &amp; Cloud Sync
            </text>
            <text x="799" y="74" textAnchor="middle" fill="#334155" fontSize="10.5">
              AES-256-GCM SQLite Vault
            </text>
            <text x="799" y="96" textAnchor="middle" fill="#334155" fontSize="10.5">
              128-bit GCM Auth Tags
            </text>
            <text x="799" y="118" textAnchor="middle" fill="#334155" fontSize="10.5">
              Paillier Encrypted Sums
            </text>
            <text x="799" y="144" textAnchor="middle" fill="#0F766E" fontSize="10" fontWeight="600">
              Encrypted Summary Sync
            </text>
          </svg>
        </div>
      </section>

      {/* 01–04: Core Edge Computing, IoT, Real-Time Processing, and Cloud Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">01. Edge Computing</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Edge computing executes data validation, signal filtering, feature extraction, and
            lightweight inference close to the data source—such as bedside monitors or local ward
            gateways—instead of sending every raw physiological sample across a wide-area network to
            a central cloud server.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            02. IoT-Based Healthcare Monitoring
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Internet of Medical Things (IoMT) sensors—including optical pulse oximeters, automated
            oscillometric blood pressure cuffs, and bioelectrical impedance scales—continuously
            stream multi-modal vitals and environmental telemetry into edge gateways for automated
            trend analysis.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">03. Real-Time Data Processing</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Streaming windows (30 valid samples for ARDS median S/F; 10 readings for BP slope and
            spread) update incrementally in O(1)–O(W) time per tick, enabling sub-millisecond rule
            evaluation, noise rejection (<code className="font-mono text-xs">POOR_SIGNAL</code>),
            and immediate local alerts even when cloud connectivity drops.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            04. Healthcare Analytics Across Case Studies
          </h2>
          <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5 leading-relaxed">
            <li>
              <span className="font-medium text-slate-800">Case I (ARDS):</span> Rolling 30-sample
              median of S/F = SpO2 / FiO2 (for SpO2 ≤ 97%) with configurable screening threshold.
            </li>
            <li>
              <span className="font-medium text-slate-800">Case II (BP):</span> MAP = (SBP + 2×DBP)/3,
              pulse pressure, shock index, and synthetic logistic regression over 6 window features.
            </li>
            <li>
              <span className="font-medium text-slate-800">Case III (Heat):</span> US NWS Rothfusz
              Heat Index fused with height/weight BMI, weight loss %, and body water % for +1
              personal risk escalation.
            </li>
          </ul>
        </section>
      </div>

      {/* 05. Cloud vs Edge Computing Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          05. Cloud Computing vs. Edge Computing in Healthcare
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Dimension</th>
                <th className="py-2.5 pr-4">Edge Computing (Local Node / Gateway)</th>
                <th className="py-2.5">Cloud Computing (Central Data Center)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900">Alert Latency</td>
                <td className="py-2.5 pr-4">Sub-millisecond local evaluation without WAN round-trip</td>
                <td className="py-2.5">Tens to hundreds of milliseconds plus network jitter</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900">Offline Continuity</td>
                <td className="py-2.5 pr-4">Continues monitoring and alerting autonomously offline</td>
                <td className="py-2.5">Alerting halts if WAN or cloud endpoint is unreachable</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900">Privacy &amp; Bandwidth</td>
                <td className="py-2.5 pr-4">Raw data stays local; only encrypted summaries sync</td>
                <td className="py-2.5">Higher bandwidth consumption and broader PHI exposure</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-900">Primary Role</td>
                <td className="py-2.5 pr-4">Signal filtering, rolling stats, real-time screening</td>
                <td className="py-2.5">Large-scale model training, multi-hospital research</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Diagram 2: Security & Privacy Cryptographic Workflow */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Visual Workflow: Healthcare Cryptographic Protection Stack
          </h2>
          <p className="text-xs text-slate-500">
            How HMAC pseudonymisation, AES-256-GCM authenticated encryption, and Paillier homomorphic aggregation protect patient data
          </p>
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 900 165"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="Healthcare Cryptographic Workflow Diagram"
          >
            <defs>
              <marker id="arrowBlue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M 0 1 L 7 4 L 0 7 Z" fill="#1D4ED8" />
              </marker>
            </defs>

            <rect x="10" y="30" width="165" height="105" rx="8" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.5" />
            <text x="92" y="56" textAnchor="middle" fill="#991B1B" fontSize="11.5" fontWeight="700">
              Raw Patient ID
            </text>
            <text x="92" y="80" textAnchor="middle" fill="#7F1D1D" fontSize="10.5" fontFamily="monospace">
              PT-ICU-01 + Vitals
            </text>
            <text x="92" y="106" textAnchor="middle" fill="#991B1B" fontSize="9.5">
              Never stored raw on disk
            </text>

            <line x1="175" y1="82" x2="215" y2="82" stroke="#1D4ED8" strokeWidth="1.75" markerEnd="url(#arrowBlue)" />

            <rect x="218" y="30" width="195" height="105" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
            <text x="315" y="56" textAnchor="middle" fill="#1E3A8A" fontSize="11.5" fontWeight="700">
              HMAC-SHA256 Salt
            </text>
            <text x="315" y="80" textAnchor="middle" fill="#1E40AF" fontSize="10.5" fontFamily="monospace">
              PSN-XXXX-XXXX
            </text>
            <text x="315" y="106" textAnchor="middle" fill="#475569" fontSize="9.5">
              Server-side secret salt only
            </text>

            <line x1="413" y1="62" x2="460" y2="48" stroke="#1D4ED8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />
            <line x1="413" y1="102" x2="460" y2="116" stroke="#1D4ED8" strokeWidth="1.5" markerEnd="url(#arrowBlue)" />

            <rect x="464" y="12" width="424" height="62" rx="8" fill="#F0FDFA" stroke="#5EEAD4" strokeWidth="1.5" />
            <text x="480" y="34" fill="#115E59" fontSize="11.5" fontWeight="700">
              AES-256-GCM Authenticated Storage (Confidentiality + Integrity)
            </text>
            <text x="480" y="56" fill="#0F766E" fontSize="10" fontFamily="monospace">
              Random 96-bit IV + Ciphertext + 128-bit GCM Auth Tag → Detects 1-bit Tamper
            </text>

            <rect x="464" y="88" width="424" height="62" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <text x="480" y="110" fill="#0F172A" fontSize="11.5" fontWeight="700">
              Paillier Additive Homomorphic Aggregation (Privacy-Preserving Analytics)
            </text>
            <text x="480" y="132" fill="#334155" fontSize="10" fontFamily="monospace">
              E(m1) · E(m2) mod n² = E(m1 + m2) → Sum computed on ciphertexts only
            </text>
          </svg>
        </div>
      </section>

      {/* 06–09: Security & Cryptographic Concepts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">06. AES-256-GCM Encryption</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Advanced Encryption Standard with a 256-bit key in Galois/Counter Mode (AEAD) uses a
            unique 96-bit random IV per record to ensure semantic security while simultaneously
            producing a 128-bit authentication tag. Demonstrated both in the browser via{' '}
            <code className="font-mono text-xs">window.crypto.subtle</code> (non-extractable key)
            and in the Node.js SQLite vault.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            07. HMAC-SHA256 Pseudonymisation
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Keyed Hash Message Authentication Code (HMAC-SHA256) maps direct identifiers (such as
            patient chart IDs) into deterministic, unlinkable pseudonyms (e.g.{' '}
            <code className="font-mono text-xs">PSN-A4F1-90C2</code>) using a server-only secret
            salt, preventing re-identification from database dumps or dictionary attacks.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            08. Paillier Homomorphic Encryption
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Paillier is an asymmetric partially homomorphic cryptosystem where multiplying two
            ciphertexts modulo <code className="font-mono text-xs">n²</code> yields the encryption of
            their plaintext sum. An aggregator can compute ward-wide averages over encrypted MAP or
            SpO2 readings without ever possessing the private key or viewing individual records.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            09. Data Integrity &amp; Authentication
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Confidentiality alone cannot prevent silent corruption or malicious alteration of
            medical records. AES-256-GCM verifies the 128-bit GMAC authentication tag prior to
            releasing plaintext—if even a single bit of stored ciphertext is flipped, decryption
            immediately aborts and flags <code className="font-mono text-xs">TAMPER_DETECTED</code>.
          </p>
        </section>
      </div>

      {/* 10. Benefits, Limitations & Exact Verbatim Safety Disclaimer */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          10. Benefits &amp; Limitations of Edge Healthcare Systems
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm text-slate-600">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">Key Benefits</h3>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>Low-latency bedside alerting independent of internet/cloud availability.</li>
              <li>Reduced upstream network bandwidth by summarizing high-frequency streams locally.</li>
              <li>Stronger privacy posture via local pseudonymisation and authenticated encryption.</li>
            </ul>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-900">Academic &amp; System Limitations</h3>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>Edge nodes have constrained compute/RAM compared to cloud GPU clusters.</li>
              <li>All physiological data and logistic regression training trajectories in this prototype are synthetic.</li>
              <li>Real clinical deployment requires certified medical hardware, IRB-approved clinical trials, and regulatory clearance.</li>
            </ul>
          </div>
        </div>

        <div className="p-3.5 text-xs font-medium text-amber-950 bg-amber-50 border border-amber-200 rounded-lg leading-relaxed">
          <span className="font-semibold">Educational &amp; Safety Disclaimer:</span>{' '}
          {EDUCATIONAL_DISCLAIMER}
        </div>
      </section>
    </div>
  );
}
