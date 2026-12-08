import type {
  ArdsReadingInput,
  BpReadingInput,
  HeatPersonId,
  HeatReadingInput,
} from './types.ts';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

export const SIMULATION_INTERVAL_LIMITS = {
  minMs: 300,
  maxMs: 5000,
  presets: [
    { label: '0.5s (Fast)', value: 500 },
    { label: '1.0s (Default)', value: 1000 },
    { label: '2.0s (Moderate)', value: 2000 },
    { label: '3.0s (Slow)', value: 3000 },
  ],
} as const;

export function clampSimulationIntervalMs(value: number, fallback = 1000): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.round(
    Math.max(SIMULATION_INTERVAL_LIMITS.minMs, Math.min(SIMULATION_INTERVAL_LIMITS.maxMs, value)),
  );
}

function parseFiniteNumber(raw: unknown): { missing: boolean; value: number | null } {
  if (raw === undefined || raw === null) {
    return { missing: true, value: null };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') return { missing: true, value: null };
    const parsed = Number(trimmed);
    return Number.isFinite(parsed)
      ? { missing: false, value: parsed }
      : { missing: false, value: null };
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? { missing: false, value: raw } : { missing: false, value: null };
  }
  return { missing: false, value: null };
}

function checkNumericField(
  raw: unknown,
  label: string,
  min: number,
  max: number,
  unit: string,
): { value: number | null; error: string | null } {
  const parsed = parseFiniteNumber(raw);
  if (parsed.missing) {
    return { value: null, error: `${label} is required.` };
  }
  if (parsed.value === null) {
    return { value: null, error: `${label} must be a valid number.` };
  }
  if (parsed.value < min || parsed.value > max) {
    return {
      value: null,
      error: `${label} must be between ${min} and ${max}${unit ? ` ${unit}` : ''}.`,
    };
  }
  return { value: parsed.value, error: null };
}

function checkOptionalNumericField(
  raw: unknown,
  label: string,
  min: number,
  max: number,
  unit: string,
  defaultValue: number,
): { value: number; error: string | null } {
  const parsed = parseFiniteNumber(raw);
  if (parsed.missing) {
    return { value: defaultValue, error: null };
  }
  if (parsed.value === null) {
    return { value: defaultValue, error: `${label} must be a valid number.` };
  }
  if (parsed.value < min || parsed.value > max) {
    return {
      value: defaultValue,
      error: `${label} must be between ${min} and ${max}${unit ? ` ${unit}` : ''}.`,
    };
  }
  return { value: parsed.value, error: null };
}

export function validateArdsInput(raw: Record<string, unknown>): ValidationResult<ArdsReadingInput> {
  const fieldErrors: Record<string, string> = {};

  const spo2 = checkNumericField(raw.spo2, 'SpO2', 40, 100, '%');
  if (spo2.error) fieldErrors.spo2 = spo2.error;

  const fio2 = checkNumericField(raw.fio2, 'FiO2', 0.21, 1.0, 'fraction');
  if (fio2.error) fieldErrors.fio2 = fio2.error;

  const pulseRate = checkOptionalNumericField(raw.pulseRate, 'Pulse Rate', 35, 220, 'bpm', 82);
  if (pulseRate.error) fieldErrors.pulseRate = pulseRate.error;

  const perfusionIndex = checkNumericField(raw.perfusionIndex, 'Perfusion Index', 0.05, 25, '%');
  if (perfusionIndex.error) fieldErrors.perfusionIndex = perfusionIndex.error;

  const signalStrength = checkNumericField(raw.signalStrength, 'Signal Strength', 0, 100, '%');
  if (signalStrength.error) fieldErrors.signalStrength = signalStrength.error;

  let patientId: string | undefined;
  if (raw.patientId !== undefined && raw.patientId !== null) {
    if (typeof raw.patientId !== 'string') {
      fieldErrors.patientId = 'Patient ID must be text.';
    } else {
      const cleaned = raw.patientId.trim();
      if (cleaned.length > 32) {
        fieldErrors.patientId = 'Patient ID must be 32 characters or fewer.';
      } else if (cleaned.length > 0) {
        patientId = cleaned;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: Object.values(fieldErrors).join(' '),
    };
  }

  return {
    ok: true,
    value: {
      patientId,
      spo2: spo2.value!,
      fio2: fio2.value!,
      pulseRate: Math.round(pulseRate.value),
      perfusionIndex: perfusionIndex.value!,
      signalStrength: signalStrength.value!,
      source: raw.source === 'simulation' ? 'simulation' : 'manual',
    },
  };
}

export function validateBpInput(raw: Record<string, unknown>): ValidationResult<BpReadingInput> {
  const fieldErrors: Record<string, string> = {};

  const sbp = checkNumericField(raw.sbp, 'Systolic BP (SBP)', 50, 250, 'mmHg');
  if (sbp.error) fieldErrors.sbp = sbp.error;

  const dbp = checkNumericField(raw.dbp, 'Diastolic BP (DBP)', 25, 160, 'mmHg');
  if (dbp.error) fieldErrors.dbp = dbp.error;

  const heartRate = checkOptionalNumericField(raw.heartRate, 'Heart Rate', 35, 220, 'bpm', 78);
  if (heartRate.error) fieldErrors.heartRate = heartRate.error;

  if (sbp.value !== null && dbp.value !== null) {
    if (sbp.value <= dbp.value) {
      fieldErrors.sbp = 'SBP must be greater than DBP.';
    } else if (sbp.value - dbp.value < 5) {
      fieldErrors.sbp = 'Pulse pressure (SBP − DBP) must be at least 5 mmHg.';
    }
  }

  let patientId: string | undefined;
  if (raw.patientId !== undefined && raw.patientId !== null) {
    if (typeof raw.patientId !== 'string') {
      fieldErrors.patientId = 'Patient ID must be text.';
    } else {
      const cleaned = raw.patientId.trim();
      if (cleaned.length > 32) {
        fieldErrors.patientId = 'Patient ID must be 32 characters or fewer.';
      } else if (cleaned.length > 0) {
        patientId = cleaned;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: Object.values(fieldErrors).join(' '),
    };
  }

  return {
    ok: true,
    value: {
      patientId,
      sbp: sbp.value!,
      dbp: dbp.value!,
      heartRate: Math.round(heartRate.value),
      source: raw.source === 'simulation' ? 'simulation' : 'manual',
    },
  };
}

export function validateHeatInput(raw: Record<string, unknown>): ValidationResult<HeatReadingInput> {
  const fieldErrors: Record<string, string> = {};

  const personId = raw.personId;
  if (personId !== 'PERSON_A' && personId !== 'PERSON_B') {
    fieldErrors.personId = 'Subject must be PERSON_A or PERSON_B.';
  }

  const weightKg = checkNumericField(raw.weightKg, 'Current Weight', 25, 250, 'kg');
  if (weightKg.error) fieldErrors.weightKg = weightKg.error;

  const baselineWeightKg = checkNumericField(raw.baselineWeightKg, 'Baseline Weight', 25, 250, 'kg');
  if (baselineWeightKg.error) fieldErrors.baselineWeightKg = baselineWeightKg.error;

  if (weightKg.value !== null && baselineWeightKg.value !== null) {
    const ratio = weightKg.value / baselineWeightKg.value;
    if (ratio < 0.7 || ratio > 1.3) {
      fieldErrors.weightKg =
        'Current weight cannot deviate by more than ±30% from baseline weight in a single session.';
    }
  }

  const bodyWaterPct = checkNumericField(raw.bodyWaterPct, 'Body Water', 20, 85, '%');
  if (bodyWaterPct.error) fieldErrors.bodyWaterPct = bodyWaterPct.error;

  // Accept heightCm (auto-computes BMI = weight / height_m^2) or explicit bmi for backward compatibility
  const heightParsed = parseFiniteNumber(raw.heightCm);
  const bmiParsed = parseFiniteNumber(raw.bmi);

  let resolvedHeightCm: number | null = null;
  let resolvedBmi: number | null = null;

  if (!heightParsed.missing) {
    const heightCheck = checkNumericField(raw.heightCm, 'Height', 100, 230, 'cm');
    if (heightCheck.error) {
      fieldErrors.heightCm = heightCheck.error;
    } else {
      resolvedHeightCm = heightCheck.value;
      if (weightKg.value !== null && resolvedHeightCm !== null) {
        const heightM = resolvedHeightCm / 100;
        const computedBmi = Number((weightKg.value / (heightM * heightM)).toFixed(1));
        if (computedBmi < 10 || computedBmi > 75) {
          fieldErrors.heightCm = `Computed BMI (${computedBmi} kg/m²) is outside physiological range (10–75).`;
        } else {
          resolvedBmi = computedBmi;
        }
      }
    }
  } else if (!bmiParsed.missing) {
    const bmiCheck = checkNumericField(raw.bmi, 'BMI', 12, 65, 'kg/m²');
    if (bmiCheck.error) {
      fieldErrors.bmi = bmiCheck.error;
    } else {
      resolvedBmi = bmiCheck.value;
      if (weightKg.value !== null && resolvedBmi !== null) {
        resolvedHeightCm = Math.round(Math.sqrt(weightKg.value / resolvedBmi) * 100);
      }
    }
  } else {
    fieldErrors.heightCm = 'Height (cm) is required to calculate BMI.';
  }

  const tempC = checkNumericField(raw.tempC, 'Room Temperature', -10, 60, '°C');
  if (tempC.error) fieldErrors.tempC = tempC.error;

  const humidityPct = checkNumericField(raw.humidityPct, 'Relative Humidity', 0, 100, '%');
  if (humidityPct.error) fieldErrors.humidityPct = humidityPct.error;

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: Object.values(fieldErrors).join(' '),
    };
  }

  return {
    ok: true,
    value: {
      personId: personId as HeatPersonId,
      heightCm: resolvedHeightCm ?? 172,
      weightKg: weightKg.value!,
      baselineWeightKg: baselineWeightKg.value!,
      bodyWaterPct: bodyWaterPct.value!,
      bmi: resolvedBmi!,
      tempC: tempC.value!,
      humidityPct: humidityPct.value!,
      source: raw.source === 'simulation' ? 'simulation' : 'manual',
    },
  };
}
