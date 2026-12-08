import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  batchWarmupArds,
  fetchSnapshot,
  loadSampleSessionApi,
  resetSystem,
  setCloudMode,
  startNewSessionApi,
  submitArdsReading,
  submitBpReading,
  submitHeatReading,
  updateArdsConfigApi,
} from '../lib/api.ts';
import {
  type ArdsScenario,
  type BpScenario,
  type HeatScenario,
  createArdsSimulatorState,
  createBpSimulatorState,
  createHeatSimulatorState,
  nextArdsSimulatedReading,
  nextBpSimulatedReading,
  nextHeatSimulatedReading,
} from '../lib/simulators.ts';
import type {
  ArdsReadingInput,
  BpReadingInput,
  DashboardSnapshot,
  HeatReadingInput,
} from '../shared/types.ts';
import { clampSimulationIntervalMs } from '../shared/validation.ts';

export type { ArdsScenario, BpScenario, HeatScenario };

interface EdgeCareContextValue {
  snapshot: DashboardSnapshot | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  refresh: () => Promise<void>;

  // Independent simulation flags, scenarios, and configurable intervals
  ardsRunning: boolean;
  setArdsRunning: (val: boolean) => void;
  ardsScenario: ArdsScenario;
  setArdsScenario: (s: ArdsScenario) => void;
  ardsIntervalMs: number;
  setArdsIntervalMs: (ms: number) => void;

  bpRunning: boolean;
  setBpRunning: (val: boolean) => void;
  bpScenario: BpScenario;
  setBpScenario: (s: BpScenario) => void;
  bpIntervalMs: number;
  setBpIntervalMs: (ms: number) => void;

  heatRunning: boolean;
  setHeatRunning: (val: boolean) => void;
  heatScenario: HeatScenario;
  setHeatScenario: (s: HeatScenario) => void;
  heatIntervalMs: number;
  setHeatIntervalMs: (ms: number) => void;

  // Manual & action triggers
  sendArds: (input: ArdsReadingInput) => Promise<void>;
  updateArdsThreshold: (thresholdSf: number) => Promise<void>;
  warmupArdsWindow: (count?: number) => Promise<void>;
  sendBp: (input: BpReadingInput) => Promise<void>;
  sendHeat: (input: HeatReadingInput) => Promise<void>;
  toggleCloudMode: (mode: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE') => Promise<void>;
  createNewSession: () => Promise<void>;
  loadSampleSession: () => Promise<void>;
  resetScope: (scope: 'ALL' | 'ARDS' | 'BP' | 'HEAT') => Promise<void>;
}

const EdgeCareContext = createContext<EdgeCareContextValue | null>(null);

export function EdgeCareProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ardsRunning, setArdsRunning] = useState(false);
  const [ardsScenario, setArdsScenario] = useState<ArdsScenario>('moderate');
  const [ardsIntervalMs, setArdsIntervalMsState] = useState(1000);

  const [bpRunning, setBpRunning] = useState(false);
  const [bpScenario, setBpScenario] = useState<BpScenario>('declining');
  const [bpIntervalMs, setBpIntervalMsState] = useState(1000);

  const [heatRunning, setHeatRunning] = useState(false);
  const [heatScenario, setHeatScenario] = useState<HeatScenario>('warm_humid');
  const [heatIntervalMs, setHeatIntervalMsState] = useState(1250);

  const ardsSimRef = useRef(createArdsSimulatorState());
  const bpSimRef = useRef(createBpSimulatorState());
  const heatSimRef = useRef(createHeatSimulatorState());

  const ardsEpochRef = useRef(0);
  const bpEpochRef = useRef(0);
  const heatEpochRef = useRef(0);

  const ardsTickBusy = useRef(false);
  const bpTickBusy = useRef(false);
  const heatTickBusy = useRef(false);

  const setArdsIntervalMs = useCallback((ms: number) => {
    setArdsIntervalMsState(clampSimulationIntervalMs(ms, 1000));
  }, []);

  const setBpIntervalMs = useCallback((ms: number) => {
    setBpIntervalMsState(clampSimulationIntervalMs(ms, 1000));
  }, []);

  const setHeatIntervalMs = useCallback((ms: number) => {
    setHeatIntervalMsState(clampSimulationIntervalMs(ms, 1250));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const snap = await fetchSnapshot();
      setSnapshot(snap);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI EdgeCare server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sendArds = useCallback(async (input: ArdsReadingInput) => {
    try {
      const res = await submitArdsReading(input);
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record ARDS reading.');
      throw err;
    }
  }, []);

  const updateArdsThreshold = useCallback(async (thresholdSf: number) => {
    try {
      const res = await updateArdsConfigApi(thresholdSf);
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ARDS screening threshold.');
    }
  }, []);

  const warmupArdsWindow = useCallback(
    async (count = 28) => {
      try {
        const mapped =
          ardsScenario === 'noisy' || ardsScenario === 'deteriorating' ? 'moderate' : ardsScenario;
        const res = await batchWarmupArds(count, mapped);
        setSnapshot(res.snapshot);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Warm-up failed.');
      }
    },
    [ardsScenario],
  );

  const sendBp = useCallback(async (input: BpReadingInput) => {
    try {
      const res = await submitBpReading(input);
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record BP reading.');
      throw err;
    }
  }, []);

  const sendHeat = useCallback(async (input: HeatReadingInput) => {
    try {
      const res = await submitHeatReading(input);
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record Heat Index reading.');
      throw err;
    }
  }, []);

  const toggleCloudMode = useCallback(
    async (mode: 'ONLINE_ENCRYPTED_SYNC' | 'EDGE_AUTONOMOUS_OFFLINE') => {
      try {
        const res = await setCloudMode(mode);
        setSnapshot(res.snapshot);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to toggle cloud simulation mode.');
      }
    },
    [],
  );

  const createNewSession = useCallback(async () => {
    try {
      const res = await startNewSessionApi();
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create monitoring session.');
    }
  }, []);

  const loadSampleSession = useCallback(async () => {
    try {
      const res = await loadSampleSessionApi();
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sample demonstration session.');
    }
  }, []);

  const resetScope = useCallback(async (scope: 'ALL' | 'ARDS' | 'BP' | 'HEAT') => {
    if (scope === 'ALL' || scope === 'ARDS') {
      ardsEpochRef.current += 1;
      setArdsRunning(false);
      ardsSimRef.current = createArdsSimulatorState();
    }
    if (scope === 'ALL' || scope === 'BP') {
      bpEpochRef.current += 1;
      setBpRunning(false);
      bpSimRef.current = createBpSimulatorState();
    }
    if (scope === 'ALL' || scope === 'HEAT') {
      heatEpochRef.current += 1;
      setHeatRunning(false);
      heatSimRef.current = createHeatSimulatorState();
    }
    try {
      const res = await resetSystem(scope);
      setSnapshot(res.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    }
  }, []);

  // ── Case Study I Simulation Loop ────────────────────────────────────────
  useEffect(() => {
    if (!ardsRunning) return;
    let active = true;
    const epochAtStart = ardsEpochRef.current;

    const timer = window.setInterval(async () => {
      if (!active || ardsTickBusy.current || ardsEpochRef.current !== epochAtStart) return;
      ardsTickBusy.current = true;
      try {
        const { input, nextState } = nextArdsSimulatedReading(ardsSimRef.current, ardsScenario);
        ardsSimRef.current = nextState;
        const res = await submitArdsReading(input);
        if (active && ardsEpochRef.current === epochAtStart) {
          setSnapshot(res.snapshot);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'ARDS simulation tick failed.');
        }
      } finally {
        ardsTickBusy.current = false;
      }
    }, ardsIntervalMs);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [ardsRunning, ardsScenario, ardsIntervalMs]);

  // ── Case Study II Simulation Loop ───────────────────────────────────────
  useEffect(() => {
    if (!bpRunning) return;
    let active = true;
    const epochAtStart = bpEpochRef.current;

    const timer = window.setInterval(async () => {
      if (!active || bpTickBusy.current || bpEpochRef.current !== epochAtStart) return;
      bpTickBusy.current = true;
      try {
        const { input, nextState } = nextBpSimulatedReading(bpSimRef.current, bpScenario);
        bpSimRef.current = nextState;
        const res = await submitBpReading(input);
        if (active && bpEpochRef.current === epochAtStart) {
          setSnapshot(res.snapshot);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'BP simulation tick failed.');
        }
      } finally {
        bpTickBusy.current = false;
      }
    }, bpIntervalMs);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [bpRunning, bpScenario, bpIntervalMs]);

  // ── Case Study III Simulation Loop ──────────────────────────────────────
  useEffect(() => {
    if (!heatRunning) return;
    let active = true;
    const epochAtStart = heatEpochRef.current;

    const timer = window.setInterval(async () => {
      if (!active || heatTickBusy.current || heatEpochRef.current !== epochAtStart) return;
      heatTickBusy.current = true;
      try {
        const { input, nextState } = nextHeatSimulatedReading(heatSimRef.current, heatScenario);
        heatSimRef.current = nextState;
        const res = await submitHeatReading(input);
        if (active && heatEpochRef.current === epochAtStart) {
          setSnapshot(res.snapshot);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Heat Index simulation tick failed.');
        }
      } finally {
        heatTickBusy.current = false;
      }
    }, heatIntervalMs);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [heatRunning, heatScenario, heatIntervalMs]);

  return (
    <EdgeCareContext.Provider
      value={{
        snapshot,
        loading,
        error,
        clearError: () => setError(null),
        refresh,
        ardsRunning,
        setArdsRunning,
        ardsScenario,
        setArdsScenario,
        ardsIntervalMs,
        setArdsIntervalMs,
        bpRunning,
        setBpRunning,
        bpScenario,
        setBpScenario,
        bpIntervalMs,
        setBpIntervalMs,
        heatRunning,
        setHeatRunning,
        heatScenario,
        setHeatScenario,
        heatIntervalMs,
        setHeatIntervalMs,
        sendArds,
        updateArdsThreshold,
        warmupArdsWindow,
        sendBp,
        sendHeat,
        toggleCloudMode,
        createNewSession,
        loadSampleSession,
        resetScope,
      }}
    >
      {children}
    </EdgeCareContext.Provider>
  );
}

export function useEdgeCare() {
  const ctx = useContext(EdgeCareContext);
  if (!ctx) throw new Error('useEdgeCare must be used inside EdgeCareProvider');
  return ctx;
}
