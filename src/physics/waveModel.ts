export type TimeMode = 'single' | 'continuous';

export interface LayerVisibility {
  incident: boolean;
  reflected: boolean;
  resultant: boolean;
  nodesAntinodes: boolean;
}

export interface WaveSample {
  y1: number;
  y2: number;
  yTot: number;
  hasIncident: boolean;
  hasReflected: boolean;
}

export interface HarmonicInfo {
  frequency: number;
  wavelength: number;
  k: number;
  omega: number;
  period: number;
  /** Ratio L / (lambda / 2) = 2Lf / v */
  halfWaveRatio: number;
  /** Nearest integer harmonic index (1..5 if within range) */
  nearestN: number;
  /** True when frequency matches a resonant harmonic f_n within tight tolerance */
  isResonant: boolean;
  /** Exact resonant harmonic number (1..5) or null if off-resonance */
  harmonicN: number | null;
  /** Human-friendly label for L in terms of lambda (e.g. "L = 3/2 λ") */
  lengthInLambdaLabel: string;
  /** Human-friendly label for lambda in terms of L (e.g. "λ = 2/3 L") */
  lambdaInLengthLabel: string;
  /** Maximum boundary displacement envelope at x = 0 in steady-state: 2A * |sin(kL)| */
  leftBoundaryMaxAmp: number;
}

export type PhaseKind =
  | 'initial'
  | 'propagating'
  | 'reflecting'
  | 'overlapping'
  | 'completed'
  | 'continuous';

export type InterferenceKind = 'none' | 'constructive' | 'destructive' | 'intermediate';

export interface DidacticState {
  phaseKind: PhaseKind;
  phaseLabel: string;
  interferenceKind: InterferenceKind;
  interferenceLabel: string;
  /** |cos(kL - omega*t)| between 0 (destructive) and 1 (constructive) */
  interferenceFactor: number;
  headline: string;
  explanation: string;
  constraintNote: string;
}

/** Fixed physical parameters of the vibrating string */
export const STRING_LENGTH = 2.0; // L = 2,00 m
export const WAVE_SPEED = 1.0; // v = 1,00 m/s
export const AMPLITUDE = 1.0; // A = 1,00 (unità normalizzate)

/** One-way transit time L / v (2,00 s) */
export const REFLECTION_TIME = STRING_LENGTH / WAVE_SPEED;
/** Full single-reflection window 2L / v (4,00 s) */
export const SINGLE_WINDOW_END = (2 * STRING_LENGTH) / WAVE_SPEED;

/** Fundamental frequency f_1 = v / (2L) = 0,25 Hz */
export const FUNDAMENTAL_FREQ = WAVE_SPEED / (2 * STRING_LENGTH);

export const HARMONICS = [1, 2, 3, 4, 5] as const;
export type HarmonicNumber = (typeof HARMONICS)[number];

export const MIN_FREQ = 0.15; // ratio = 0,60
export const MAX_FREQ = 1.45; // ratio = 5,80
export const FREQ_STEP = 0.005; // hits 0.25, 0.50, 0.75, 1.00, 1.25 exactly

/** Single step increment Δt for frame-by-frame control (in seconds) */
export const STEP_DT = 0.05;

/** Tolerance on ratio L / (λ/2) to count as resonant */
export const RESONANCE_RATIO_TOLERANCE = 0.018;

export const SPEED_PRESETS = [0.25, 0.5, 1, 1.5] as const;

export function harmonicFrequency(n: number): number {
  return n * FUNDAMENTAL_FREQ;
}

export function formatIt(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace('.', ',');
}

function getHarmonicFractions(n: number): {
  lengthInLambda: string;
  lambdaInLength: string;
} {
  switch (n) {
    case 1:
      return { lengthInLambda: 'L = 1/2 λ', lambdaInLength: 'λ = 2L' };
    case 2:
      return { lengthInLambda: 'L = λ', lambdaInLength: 'λ = L' };
    case 3:
      return { lengthInLambda: 'L = 3/2 λ', lambdaInLength: 'λ = 2/3 L' };
    case 4:
      return { lengthInLambda: 'L = 2 λ', lambdaInLength: 'λ = 1/2 L' };
    case 5:
      return { lengthInLambda: 'L = 5/2 λ', lambdaInLength: 'λ = 2/5 L' };
    default: {
      if (n % 2 === 0) {
        return {
          lengthInLambda: `L = ${n / 2} λ`,
          lambdaInLength: `λ = 1/${n / 2} L`,
        };
      }
      return {
        lengthInLambda: `L = ${n}/2 λ`,
        lambdaInLength: `λ = 2/${n} L`,
      };
    }
  }
}

export function getHarmonicOrdinalLabel(n: number): string {
  if (n === 1) return '1ª armonica (fondamentale)';
  return `${n}ª armonica`;
}

export function getHarmonicInfo(frequency: number): HarmonicInfo {
  const f = Math.max(MIN_FREQ, Math.min(MAX_FREQ, frequency));
  const wavelength = WAVE_SPEED / f;
  const k = (2 * Math.PI) / wavelength;
  const omega = 2 * Math.PI * f;
  const period = 1 / f;
  const halfWaveRatio = (2 * STRING_LENGTH * f) / WAVE_SPEED; // L / (λ/2)
  const nearestN = Math.round(halfWaveRatio);
  const isResonant =
    nearestN >= 1 &&
    nearestN <= 6 &&
    Math.abs(halfWaveRatio - nearestN) <= RESONANCE_RATIO_TOLERANCE;
  const harmonicN = isResonant ? nearestN : null;

  let lengthInLambdaLabel: string;
  let lambdaInLengthLabel: string;

  if (harmonicN !== null) {
    const fracs = getHarmonicFractions(harmonicN);
    lengthInLambdaLabel = fracs.lengthInLambda;
    lambdaInLengthLabel = fracs.lambdaInLength;
  } else {
    const lengthInLambda = STRING_LENGTH / wavelength;
    const lambdaInLength = wavelength / STRING_LENGTH;
    lengthInLambdaLabel = `L ≈ ${formatIt(lengthInLambda, 2)} λ`;
    lambdaInLengthLabel = `λ ≈ ${formatIt(lambdaInLength, 2)} L`;
  }

  // Exact steady-state amplitude envelope at x = 0: |y_tot(0, t)|_max = 2A |sin(kL)|
  const leftBoundaryMaxAmp =
    harmonicN !== null ? 0 : 2 * AMPLITUDE * Math.abs(Math.sin(k * STRING_LENGTH));

  return {
    frequency: f,
    wavelength,
    k,
    omega,
    period,
    halfWaveRatio,
    nearestN,
    isResonant,
    harmonicN,
    lengthInLambdaLabel,
    lambdaInLengthLabel,
    leftBoundaryMaxAmp,
  };
}

/**
 * Incident wave generated at x = 0 traveling right (+x):
 * y1(x, t) = A * sin(k*x - ω*t) for x <= v*t (0 elsewhere in single mode)
 */
export function evaluateIncident(
  x: number,
  t: number,
  k: number,
  omega: number,
  mode: TimeMode
): { value: number; active: boolean } {
  if (mode === 'single') {
    const front = WAVE_SPEED * t;
    if (x > front + 1e-9 || t <= 0) {
      return { value: 0, active: false };
    }
  }
  return {
    value: AMPLITUDE * Math.sin(k * x - omega * t),
    active: true,
  };
}

/**
 * Reflected wave from fixed right end x = L with phase inversion π traveling left (-x):
 * y2(x, t) = -A * sin(k*(2L - x) - ω*t) for x >= 2L - v*t and t > L/v (0 elsewhere in single mode)
 */
export function evaluateReflected(
  x: number,
  t: number,
  k: number,
  omega: number,
  mode: TimeMode
): { value: number; active: boolean } {
  if (mode === 'single') {
    if (t <= REFLECTION_TIME) {
      return { value: 0, active: false };
    }
    const backFront = 2 * STRING_LENGTH - WAVE_SPEED * t;
    if (x < backFront - 1e-9) {
      return { value: 0, active: false };
    }
  }
  return {
    value: -AMPLITUDE * Math.sin(k * (2 * STRING_LENGTH - x) - omega * t),
    active: true,
  };
}

/**
 * Superposition: y_tot(x, t) = y1(x, t) + y2(x, t)
 */
export function evaluateWave(
  x: number,
  t: number,
  info: HarmonicInfo,
  mode: TimeMode
): WaveSample {
  const inc = evaluateIncident(x, t, info.k, info.omega, mode);
  const ref = evaluateReflected(x, t, info.k, info.omega, mode);
  return {
    y1: inc.value,
    y2: ref.value,
    yTot: inc.value + ref.value,
    hasIncident: inc.active,
    hasReflected: ref.active,
  };
}

/** Node positions x_m = m * L / n for m = 0..n (only valid at resonance) */
export function getNodePositions(n: number): number[] {
  const nodes: number[] = [];
  for (let m = 0; m <= n; m++) {
    nodes.push((m * STRING_LENGTH) / n);
  }
  return nodes;
}

/** Antinode (ventre) positions x_m = (m + 0.5) * L / n for m = 0..n-1 */
export function getAntinodePositions(n: number): number[] {
  const antinodes: number[] = [];
  for (let m = 0; m < n; m++) {
    antinodes.push(((m + 0.5) * STRING_LENGTH) / n);
  }
  return antinodes;
}

/** Dynamic pedagogical commentary adapted to live time, mode, interference, and resonance */
export function getDidacticState(
  t: number,
  mode: TimeMode,
  info: HarmonicInfo
): DidacticState {
  // Using identity: y1 + y2 = 2A * sin(k(x - L)) * cos(kL - ωt)
  const interferenceFactor = Math.abs(Math.cos(info.k * STRING_LENGTH - info.omega * t));

  const classifyInterference = (): {
    kind: InterferenceKind;
    label: string;
    detail: string;
  } => {
    if (interferenceFactor >= 0.86) {
      return {
        kind: 'constructive',
        label: 'Costruttiva',
        detail:
          'Onda incidente e riflessa sono quasi in fase: le loro elongazioni si sommano fino a raggiungere ampiezza ±2A nei ventri.',
      };
    }
    if (interferenceFactor <= 0.22) {
      return {
        kind: 'destructive',
        label: 'Distruttiva',
        detail:
          'Le due onde sono quasi in opposizione di fase e si compensano: la corda transita vicino all’asse y = 0 con massima velocità trasversale.',
      };
    }
    return {
      kind: 'intermediate',
      label: 'Intermedia',
      detail:
        'La forma della corda è data istante per istante dalla somma algebrica y₁(x,t) + y₂(x,t) tra i due fronti che si attraversano.',
    };
  };

  const constraintNote = info.isResonant && info.harmonicN !== null
    ? `Condizione di risonanza soddisfatta (${info.lengthInLambdaLabel}): in x = 0 l’interferenza mantiene sempre un nodo fisso (y_tot = 0), compatibile con entrambi i vincoli.`
    : `Fuori risonanza: L / (λ/2) = ${formatIt(info.halfWaveRatio, 2)} non è intero. La sovrapposizione produce in x = 0 un’oscillazione di ampiezza massima ${formatIt(info.leftBoundaryMaxAmp, 2)} A, incompatibile con il vincolo fisso.`;

  if (mode === 'continuous') {
    const inter = classifyInterference();
    if (info.isResonant && info.harmonicN !== null) {
      const n = info.harmonicN;
      const internalNodes = n - 1;
      const nodeWord = internalNodes === 1 ? '1 nodo interno' : `${internalNodes} nodi interni`;
      return {
        phaseKind: 'continuous',
        phaseLabel: 'Onda stazionaria',
        interferenceKind: inter.kind,
        interferenceLabel: inter.label,
        interferenceFactor,
        headline: `${getHarmonicOrdinalLabel(n)} — interferenza ${inter.label.toLowerCase()}`,
        explanation: `${inter.detail} Si osservano ${n} ventri oscillanti e ${nodeWord} (oltre ai due estremi fissi x = 0 e x = L).`,
        constraintNote,
      };
    }
    return {
      phaseKind: 'continuous',
      phaseLabel: 'Sovrapposizione continua',
      interferenceKind: inter.kind,
      interferenceLabel: inter.label,
      interferenceFactor,
      headline: `Regime fuori risonanza — interferenza ${inter.label.toLowerCase()}`,
      explanation: `${inter.detail} Il vincolo destro x = L resta fisso grazie all’inversione di fase, ma il profilo non chiude un nodo all’estremo sinistro x = 0.`,
      constraintNote,
    };
  }

  // Single reflection window: 0 <= t <= 2L/v
  if (t <= 0.005) {
    return {
      phaseKind: 'initial',
      phaseLabel: 'Pronto (t = 0)',
      interferenceKind: 'none',
      interferenceLabel: 'Nessuna',
      interferenceFactor: 0,
      headline: 'Corda a riposo — in attesa della perturbazione',
      explanation:
        'Premi Play o avanza passo-passo (+Δt) per generare l’onda incidente blu y₁(x,t) da x = 0 verso il vincolo destro fisso x = L.',
      constraintNote,
    };
  }

  if (t < REFLECTION_TIME - 0.08) {
    const pct = Math.round((t / REFLECTION_TIME) * 100);
    return {
      phaseKind: 'propagating',
      phaseLabel: 'Propagazione incidente',
      interferenceKind: 'none',
      interferenceLabel: 'Solo y₁ attiva',
      interferenceFactor: 0,
      headline: `Avanzamento dell’onda incidente (${pct}% della corda)`,
      explanation:
        'L’onda y₁(x,t) si propaga verso destra a velocità costante v. Finché il fronte d’onda x = v·t non raggiunge x = L, non esiste onda riflessa e y_tot coincide con y₁.',
      constraintNote,
    };
  }

  if (t <= REFLECTION_TIME + 0.14) {
    return {
      phaseKind: 'reflecting',
      phaseLabel: 'Riflessione (Δφ = π)',
      interferenceKind: 'destructive',
      interferenceLabel: 'Inversione in x = L',
      interferenceFactor,
      headline: 'Impatto sul vincolo fisso x = L — inversione di fase di π',
      explanation:
        'Per mantenere nullo lo spostamento in x = L (terza legge di Newton), nasce l’onda riflessa rossa y₂(x,t) capovolta (sfasata di π rad) che viaggia verso sinistra con velocità −v.',
      constraintNote,
    };
  }

  if (t < SINGLE_WINDOW_END - 0.01) {
    const inter = classifyInterference();
    const overlapStart = Math.max(0, 2 * STRING_LENGTH - WAVE_SPEED * t);
    const overlapPct = Math.round(((STRING_LENGTH - overlapStart) / STRING_LENGTH) * 100);
    return {
      phaseKind: 'overlapping',
      phaseLabel: 'Sovrapposizione',
      interferenceKind: inter.kind,
      interferenceLabel: inter.label,
      interferenceFactor,
      headline: `Sovrapposizione sul ${overlapPct}% destro — interferenza ${inter.label.toLowerCase()}`,
      explanation: `${inter.detail} A sinistra del fronte riflesso (x = 2L − v·t) è ancora presente solo l’onda incidente y₁.`,
      constraintNote,
    };
  }

  // Exact end of single reflection window: t = 2L/v
  const inter = classifyInterference();
  if (info.isResonant && info.harmonicN !== null) {
    return {
      phaseKind: 'completed',
      phaseLabel: 'Finestra completata',
      interferenceKind: 'constructive',
      interferenceLabel: 'Costruttiva (±2A)',
      interferenceFactor: 1,
      headline: `Riflessione completa in t = 2L/v — risonanza n = ${info.harmonicN}`,
      explanation:
        'Il fronte riflesso ha raggiunto esattamente x = 0: su tutta la corda y₁ e y₂ si sommano in interferenza costruttiva (ampiezza ±2A nei ventri) lasciando immobili tutti i nodi, compreso x = 0.',
      constraintNote,
    };
  }

  return {
    phaseKind: 'completed',
    phaseLabel: 'Finestra completata',
    interferenceKind: inter.kind,
    interferenceLabel: inter.label,
    interferenceFactor,
    headline: 'Riflessione completa in t = 2L/v — estremo x = 0 incompatibile',
    explanation:
      'Il fronte riflesso ha raggiunto x = 0, ma poiché f non coincide con un’armonica f_n, la somma y₁ + y₂ non garantisce un nodo fisso all’estremo sinistro. Prova il regime continuo per osservare lo scarto Δy(0).',
    constraintNote,
  };
}
