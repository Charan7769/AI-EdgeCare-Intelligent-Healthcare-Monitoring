import type {
  ArdsReadingInput,
  BpReadingInput,
  HeatPersonId,
  HeatReadingInput,
} from '../shared/types.ts';

export type ArdsScenario =
  | 'normal'
  | 'mild'
  | 'moderate'
  | 'severe'
  | 'deteriorating'
  | 'noisy';

export type BpScenario = 'stable' | 'declining' | 'acute_hypotension';
export type HeatScenario = 'temperate' | 'warm_humid' | 'heatwave';

function gaussian(std = 1): number {
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

// ── Case Study I: Autocorrelated Pulse Oximeter Simulator ───────────────────

export interface ArdsSimulatorState {
  step: number;
  spo2: number;
  fio2: number;
  pulseRate: number;
  perfusionIndex: number;
  signalStrength: number;
  artifactTicksRemaining: number;
}

export function createArdsSimulatorState(): ArdsSimulatorState {
  return {
    step: 0,
    spo2: 94.0,
    fio2: 0.4,
    pulseRate: 84,
    perfusionIndex: 3.4,
    signalStrength: 88,
    artifactTicksRemaining: 0,
  };
}

export function nextArdsSimulatedReading(
  state: ArdsSimulatorState,
  scenario: ArdsScenario,
): { input: ArdsReadingInput; nextState: ArdsSimulatorState } {
  const step = state.step + 1;

  let targetSpo2 = 92.0;
  let targetFio2 = 0.46;
  let targetPulse = 94;
  let targetPi = 3.2;
  let targetSig = 87;

  if (scenario === 'normal') {
    targetSpo2 = 96.4;
    targetFio2 = 0.24;
    targetPulse = 74;
    targetPi = 4.4;
    targetSig = 92;
  } else if (scenario === 'mild') {
    targetSpo2 = 93.4;
    targetFio2 = 0.34;
    targetPulse = 86;
    targetPi = 3.6;
    targetSig = 88;
  } else if (scenario === 'moderate') {
    targetSpo2 = 91.2;
    targetFio2 = 0.48;
    targetPulse = 98;
    targetPi = 2.8;
    targetSig = 84;
  } else if (scenario === 'severe') {
    targetSpo2 = 86.2;
    targetFio2 = 0.66;
    targetPulse = 116;
    targetPi = 1.9;
    targetSig = 76;
  } else if (scenario === 'deteriorating') {
    const phase = Math.min(1, (step % 48) / 40);
    targetSpo2 = 96.2 - phase * 10.5;
    targetFio2 = 0.25 + phase * 0.45;
    targetPulse = 74 + phase * 42;
    targetPi = 4.0 - phase * 2.0;
    targetSig = 90 - phase * 14;
  } else if (scenario === 'noisy') {
    targetSpo2 = 91.8;
    targetFio2 = 0.44;
    targetPulse = 95;
    targetPi = 2.7;
    targetSig = 82;
  }

  const respWave = Math.sin(step * 0.45) * 0.45;
  const nextSpo2 = clamp(
    state.spo2 + 0.38 * (targetSpo2 - state.spo2) + respWave + gaussian(0.55),
    72,
    99.5,
  );
  const rawFio2 = state.fio2 + 0.35 * (targetFio2 - state.fio2) + gaussian(0.008);
  const nextFio2 = clamp(Math.round(rawFio2 * 100) / 100, 0.21, 1.0);
  // Compensatory pulse rate tracks hypoxia inversely
  const nextPulse = clamp(
    state.pulseRate + 0.32 * (targetPulse - state.pulseRate) + gaussian(2.4),
    52,
    158,
  );

  let artifactTicksRemaining = state.artifactTicksRemaining;
  if (artifactTicksRemaining > 0) {
    artifactTicksRemaining -= 1;
  } else if (scenario === 'noisy' && Math.random() < 0.28) {
    artifactTicksRemaining = 1 + Math.floor(Math.random() * 2);
  } else if (scenario === 'severe' && Math.random() < 0.08) {
    artifactTicksRemaining = 1;
  }

  let nextPi: number;
  let nextSig: number;
  if (artifactTicksRemaining > 0) {
    nextPi = clamp(0.35 + Math.random() * 0.48, 0.15, 0.9);
    nextSig = clamp(18 + Math.random() * 19, 10, 38);
  } else {
    nextPi = clamp(
      state.perfusionIndex + 0.35 * (targetPi - state.perfusionIndex) + gaussian(0.28),
      1.05,
      12.0,
    );
    nextSig = clamp(
      state.signalStrength + 0.35 * (targetSig - state.signalStrength) + gaussian(3.2),
      45,
      99,
    );
  }

  const nextState: ArdsSimulatorState = {
    step,
    spo2: Number(nextSpo2.toFixed(1)),
    fio2: Number(nextFio2.toFixed(2)),
    pulseRate: Math.round(nextPulse),
    perfusionIndex: Number(nextPi.toFixed(2)),
    signalStrength: Math.round(nextSig),
    artifactTicksRemaining,
  };

  return {
    nextState,
    input: {
      patientId: 'PT-ICU-01',
      spo2: nextState.spo2,
      fio2: nextState.fio2,
      pulseRate: nextState.pulseRate,
      perfusionIndex: nextState.perfusionIndex,
      signalStrength: nextState.signalStrength,
      source: 'simulation',
    },
  };
}

// ── Case Study II: Coupled Hemodynamic Blood Pressure Simulator ─────────────

export interface BpSimulatorState {
  step: number;
  map: number;
  pulsePressure: number;
  heartRate: number;
  phaseDirection: 'down' | 'recover';
}

export function createBpSimulatorState(): BpSimulatorState {
  return {
    step: 0,
    map: 88.0,
    pulsePressure: 42.0,
    heartRate: 74,
    phaseDirection: 'down',
  };
}

export function nextBpSimulatedReading(
  state: BpSimulatorState,
  scenario: BpScenario,
): { input: BpReadingInput; nextState: BpSimulatorState } {
  const step = state.step + 1;
  let map = state.map;
  let pulsePressure = state.pulsePressure;
  let phaseDirection = state.phaseDirection;

  if (scenario === 'stable') {
    const targetMap = 88.0 + Math.sin(step * 0.32) * 3.2;
    map = clamp(map + 0.35 * (targetMap - map) + gaussian(1.1), 76, 104);
    pulsePressure = clamp(pulsePressure + 0.3 * (42 - pulsePressure) + gaussian(1.4), 32, 54);
    phaseDirection = 'down';
  } else if (scenario === 'declining') {
    if (phaseDirection === 'down') {
      map = map - (1.15 + Math.random() * 0.9) + gaussian(0.75);
      if (map <= 66.2) phaseDirection = 'recover';
    } else {
      map = map + (2.0 + Math.random() * 0.9) + gaussian(0.75);
      if (map >= 87.5) phaseDirection = 'down';
    }
    map = clamp(map, 65.2, 96);
    const targetPp = 28 + ((map - 64) / 28) * 14;
    pulsePressure = clamp(pulsePressure + 0.35 * (targetPp - pulsePressure) + gaussian(1.1), 24, 48);
  } else {
    if (phaseDirection === 'down') {
      map = map - (2.3 + Math.random() * 1.4) + gaussian(0.9);
      if (map <= 56.5) phaseDirection = 'recover';
    } else {
      map = map + (3.2 + Math.random() * 1.1) + gaussian(0.9);
      if (map >= 84.0) phaseDirection = 'down';
    }
    map = clamp(map, 53, 94);
    const targetPp = 22 + ((map - 54) / 36) * 18;
    pulsePressure = clamp(pulsePressure + 0.35 * (targetPp - pulsePressure) + gaussian(1.1), 18, 46);
  }

  const dbp = clamp(Math.round((map - pulsePressure / 3) * 10) / 10, 32, 130);
  const sbp = clamp(Math.round((dbp + pulsePressure) * 10) / 10, dbp + 12, 220);

  // Baroreceptor reflex: heart rate rises as MAP falls
  const targetHr = clamp(72 + Math.max(0, 88 - map) * 1.45, 58, 138);
  const heartRate = Math.round(
    clamp(state.heartRate + 0.38 * (targetHr - state.heartRate) + gaussian(2.1), 54, 146),
  );

  const nextState: BpSimulatorState = {
    step,
    map: Number(((sbp + 2 * dbp) / 3).toFixed(2)),
    pulsePressure: Number((sbp - dbp).toFixed(2)),
    heartRate,
    phaseDirection,
  };

  return {
    nextState,
    input: {
      patientId: 'PT-WARD-04',
      sbp: Number(sbp.toFixed(1)),
      dbp: Number(dbp.toFixed(1)),
      heartRate,
      source: 'simulation',
    },
  };
}

// ── Case Study III: Shared-Room Body Composition & Heat Stress Simulator ────

export interface HeatSimulatorState {
  step: number;
  tempC: number;
  humidityPct: number;
  personALossKg: number;
  personBLossKg: number;
  personAWaterPct: number;
  personBWaterPct: number;
}

export function createHeatSimulatorState(): HeatSimulatorState {
  return {
    step: 0,
    tempC: 31.8,
    humidityPct: 62.0,
    personALossKg: 0.35,
    personBLossKg: 1.55,
    personAWaterPct: 57.6,
    personBWaterPct: 49.4,
  };
}

export function nextHeatSimulatedReading(
  state: HeatSimulatorState,
  scenario: HeatScenario,
): { input: HeatReadingInput; nextState: HeatSimulatorState } {
  const step = state.step + 1;
  const personId: HeatPersonId = step % 2 === 1 ? 'PERSON_A' : 'PERSON_B';

  let nextTempC = state.tempC;
  let nextHumidity = state.humidityPct;

  if (personId === 'PERSON_A') {
    let targetTemp = 32.0;
    let targetRh = 64.0;
    if (scenario === 'temperate') {
      targetTemp = 25.5 + Math.sin(step * 0.2) * 1.4;
      targetRh = 47.0 + Math.cos(step * 0.2) * 6.0;
    } else if (scenario === 'warm_humid') {
      targetTemp = 32.0 + Math.sin(step * 0.25) * 1.1;
      targetRh = 66.0 + Math.sin(step * 0.3) * 12.0;
    } else {
      targetTemp = 36.8 + Math.sin(step * 0.22) * 1.5;
      targetRh = 72.0 + Math.cos(step * 0.26) * 10.0;
    }

    nextTempC = clamp(state.tempC + 0.35 * (targetTemp - state.tempC) + gaussian(0.25), 16, 46);
    nextHumidity = clamp(
      state.humidityPct + 0.35 * (targetRh - state.humidityPct) + gaussian(1.4),
      15,
      95,
    );
  }

  const heatStressFactor = scenario === 'heatwave' ? 1.4 : scenario === 'warm_humid' ? 1.0 : 0.35;

  let personALossKg = state.personALossKg;
  let personBLossKg = state.personBLossKg;
  let personAWaterPct = state.personAWaterPct;
  let personBWaterPct = state.personBWaterPct;

  if (personId === 'PERSON_A') {
    const targetLossA = 0.35 + heatStressFactor * 0.25;
    personALossKg = clamp(
      personALossKg + 0.3 * (targetLossA - personALossKg) + gaussian(0.05),
      0.1,
      1.0,
    );
    personAWaterPct = clamp(
      personAWaterPct + 0.3 * (57.4 - personAWaterPct) + gaussian(0.3),
      54.0,
      61.0,
    );
  } else {
    const driftStep = 0.14 * heatStressFactor;
    personBLossKg = personBLossKg + driftStep + gaussian(0.04);
    if (personBLossKg > 2.85) {
      personBLossKg = 1.4;
    }
    personBLossKg = clamp(personBLossKg, 1.0, 3.1);
    const targetWaterB = 50.8 - (personBLossKg / 3.0) * 4.2;
    personBWaterPct = clamp(
      personBWaterPct + 0.4 * (targetWaterB - personBWaterPct) + gaussian(0.25),
      44.5,
      51.5,
    );
  }

  const heightCm = personId === 'PERSON_A' ? 175 : 173;
  const baselineWeightKg = personId === 'PERSON_A' ? 70.0 : 94.0;
  const weightKg = Number(
    (baselineWeightKg - (personId === 'PERSON_A' ? personALossKg : personBLossKg)).toFixed(2),
  );
  const bodyWaterPct = Number((personId === 'PERSON_A' ? personAWaterPct : personBWaterPct).toFixed(1));
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

  const nextState: HeatSimulatorState = {
    step,
    tempC: Number(nextTempC.toFixed(1)),
    humidityPct: Number(nextHumidity.toFixed(1)),
    personALossKg,
    personBLossKg,
    personAWaterPct,
    personBWaterPct,
  };

  return {
    nextState,
    input: {
      personId,
      heightCm,
      weightKg,
      baselineWeightKg,
      bodyWaterPct,
      bmi,
      tempC: nextState.tempC,
      humidityPct: nextState.humidityPct,
      source: 'simulation',
    },
  };
}
